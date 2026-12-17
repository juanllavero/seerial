import { DataSource, type EntityManager, type EntityTarget, type Repository } from 'typeorm';
import { SnakeNamingStrategy } from 'typeorm-naming-strategies';
import { AlbumArtistModel } from '@/api/v1/albums/infrastructure/persistence/models/AlbumArtistModel';
import { AlbumModel } from '@/api/v1/albums/infrastructure/persistence/models/AlbumModel';
import { ArtistModel } from '@/api/v1/artists/infrastructure/persistence/models/ArtistModel';
import { CatalogLinkModel } from '@/api/v1/catalog/infrastructure/persistence/models/CatalogLinkModel';
import { ExternalSourceModel } from '@/api/v1/catalog/infrastructure/persistence/models/ExternalSourceModel';
import { MusicDownloadJobModel } from '@/api/v1/catalog/infrastructure/persistence/models/MusicDownloadJobModel';
import { PlayEventModel } from '@/api/v1/music/infrastructure/persistence/models/PlayEventModel';
import { CollectionModel } from '@/api/v1/collections/infrastructure/persistence/models/CollectionModel';
import { EpisodeModel } from '@/api/v1/episodes/infrastructure/persistence/models/EpisodeModel';
import { LibraryCollectionModel } from '@/api/v1/libraries/infrastructure/persistence/models/LibraryCollectionModel';
import { LibraryModel } from '@/api/v1/libraries/infrastructure/persistence/models/LibraryModel';
import { MovieModel } from '@/api/v1/movies/infrastructure/persistence/models/MovieModel';
import { PlayListItemModel } from '@/api/v1/playlists/infrastructure/persistence/models/PlayListItemModel';
import { PlayListModel } from '@/api/v1/playlists/infrastructure/persistence/models/PlayListModel';
import { SeasonModel } from '@/api/v1/seasons/infrastructure/persistence/models/SeasonModel';
import { SeriesModel } from '@/api/v1/series/infrastructure/persistence/models/SeriesModel';
import { ServerModel } from '@/api/v1/servers/infrastructure/persistence/models/ServerModel';
import { fileSystemService } from '@/api/v1/shared/infrastructure/adapters/di/container';
import { SongModel } from '@/api/v1/songs/infrastructure/persistence/models/SongModel';
import { UserLibraryModel } from '@/api/v1/users/infrastructure/persistence/models/UserLibraryModel';
import { UserModel } from '@/api/v1/users/infrastructure/persistence/models/UserModel';
import { UserPlayListModel } from '@/api/v1/users/infrastructure/persistence/models/UserPlayListModel';
import { UserVideoPreferenceModel } from '@/api/v1/users/infrastructure/persistence/models/UserVideoPreferenceModel';
import { VideoModel } from '@/api/v1/videos/infrastructure/persistence/models/VideoModel';
import { WatchListModel } from '@/api/v1/watch-lists/infrastructure/persistence/models/WatchListModel';
import logger from '@/utils/logger';
import { foldSearchText, SEARCH_FOLD_SQL_FUNCTION } from '@/utils/searchText';

const dbLogger = logger.child({ category: 'Database' });

export class DatabaseManager {
  private constructor() {}

  public static get DB_PATH(): string {
    return fileSystemService.getExternalPath('resources/db/data.db');
  }
  public static dataSource: DataSource | null = null;

  /**
   * Deletes WatchList rows whose user no longer exists (no-op on fresh databases).
   */
  private static async removeOrphanWatchListRows(): Promise<void> {
    const dataSource = DatabaseManager.dataSource;
    if (!dataSource) return;
    const runner = dataSource.createQueryRunner();
    try {
      const tables = (await runner.query(
        `SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('WatchList', 'User')`,
      )) as { name: string }[] | undefined;
      if (Array.isArray(tables) && tables.length === 2) {
        await runner.query(
          'DELETE FROM "WatchList" WHERE "user_id" NOT IN (SELECT "id" FROM "User")',
        );
      }
    } finally {
      await runner.release();
    }
  }

  /**
   * Initialize SQLite DB with TypeORM and better-sqlite3.
   */
  public static async initializeDB(): Promise<void> {
    if (DatabaseManager.dataSource?.isInitialized) return;

    try {
      DatabaseManager.ensureDatabaseDirectory();

      // Initialize TypeORM DataSource
      DatabaseManager.dataSource = new DataSource({
        type: 'better-sqlite3',
        database: DatabaseManager.DB_PATH,
        namingStrategy: new SnakeNamingStrategy(),
        // Accent and case insensitive text matching for the library search
        prepareDatabase: (db: {
          function: (name: string, options: object, fn: (value: unknown) => string) => void;
        }) => {
          db.function(SEARCH_FOLD_SQL_FUNCTION, { deterministic: true }, (value) =>
            foldSearchText(typeof value === 'string' ? value : value == null ? '' : String(value)),
          );
        },
        entities: [
          CollectionModel,
          LibraryCollectionModel,
          WatchListModel,
          EpisodeModel,
          LibraryModel,
          MovieModel,
          PlayListModel,
          PlayListItemModel,
          SeasonModel,
          SeriesModel,
          VideoModel,
          AlbumModel,
          AlbumArtistModel,
          ArtistModel,
          SongModel,
          ServerModel,
          UserModel,
          UserLibraryModel,
          UserPlayListModel,
          PlayEventModel,
          ExternalSourceModel,
          CatalogLinkModel,
          MusicDownloadJobModel,
          UserVideoPreferenceModel,
        ],
        logging: false,
        // logger: {
        //   log: (level, message) => {
        //     if (level === 'query') {
        //       dbLogger.info({ sql: message }, "Executed SQL query");
        //     } else {
        //       dbLogger.debug({ level, message }, "TypeORM log");
        //     }
        //   }
        // },
      });

      // Init db
      await DatabaseManager.dataSource.initialize();

      // Configure db
      const connection = DatabaseManager.dataSource.createQueryRunner();
      await connection.query('PRAGMA foreign_keys = ON;');
      await connection.query('PRAGMA journal_mode = WAL;');
      await connection.query('PRAGMA busy_timeout = 5000;');
      await connection.query('PRAGMA synchronous = NORMAL;');
      await connection.release();

      // Sync models to db — always synchronise because this is a local SQLite instance.
      // In production the database lives only on the user's machine, so auto-synchronisation
      // is safe and avoids the need to ship migration files with every release.
      // WatchList.userId became a real foreign key: drop rows of already deleted users first,
      // otherwise the schema rebuild would fail on databases created before the constraint existed.
      await DatabaseManager.removeOrphanWatchListRows();

      // Karaoke stems were removed: drop their columns in place, so the schema rebuild below
      // does not have to copy the whole Song table
      await DatabaseManager.dropRemovedSongColumns();

      // Columns of the online album information: added in place, so the schema rebuild below
      // does not have to copy the Album and Artist tables
      await DatabaseManager.addMetadataColumns();

      await DatabaseManager.dataSource.synchronize();

      // One-time data migration: copy collection membership from the old junction tables
      // (CollectionMovie, CollectionSeries, CollectionAlbum) to the new direct FK columns
      // added to Movie, Series and Album. Safe to run on every startup because the UPDATE
      // is a no-op once the column is already populated.
      await DatabaseManager.migrateCollectionFKs();

      dbLogger.info('Database initialized successfully with TypeORM and better-sqlite3');
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`Database initialization failed: ${message}`);
    }
  }

  /**
   * Get the current DataSource instance
   * @throws Error if DataSource is not initialized
   */
  public static getDataSource(): DataSource {
    if (!DatabaseManager.dataSource) {
      const error = new Error('DataSource has not been initialized');
      dbLogger.error(error);
      throw error;
    }

    if (!DatabaseManager.dataSource.isInitialized) {
      const error = new Error('DataSource is not initialized');
      dbLogger.error(error);
      throw error;
    }

    return DatabaseManager.dataSource;
  }

  /**
   * Get EntityManager from DataSource
   */
  public static getEntityManager(): EntityManager {
    return DatabaseManager.getDataSource().manager;
  }

  /**
   * Get a repository for a specific entity
   * @param entity The entity class to get repository for
   */
  public static getRepository<T extends object>(entity: EntityTarget<T>): Repository<T> {
    return DatabaseManager.getDataSource().getRepository(entity);
  }

  /**
   * Create a new query runner for transactions
   */
  public static createQueryRunner() {
    return DatabaseManager.getDataSource().createQueryRunner();
  }

  /**
   * Execute raw query
   * @param sql The SQL query to execute
   * @param parameters Optional query parameters
   */
  public static async query(sql: string, parameters?: unknown[]): Promise<unknown> {
    try {
      const dataSource = DatabaseManager.getDataSource();
      return await dataSource.query(sql, parameters);
    } catch (error) {
      dbLogger.error(error, 'Error executing raw query');
      throw error;
    }
  }

  /**
   * Check if DataSource is initialized
   */
  public static isInitialized(): boolean {
    return DatabaseManager.dataSource?.isInitialized ?? false;
  }

  /**
   * Health check - verify database connection
   */
  public static async healthCheck(): Promise<boolean> {
    try {
      const dataSource = DatabaseManager.getDataSource();

      if (!dataSource.isInitialized) {
        return false;
      }

      // Try a simple query to verify connection
      await dataSource.query('SELECT 1');
      return true;
    } catch (error) {
      dbLogger.error(error, 'Health check failed');
      return false;
    }
  }

  /**
   * Run migrations
   */
  public static async runMigrations(): Promise<void> {
    try {
      const dataSource = DatabaseManager.getDataSource();
      await dataSource.runMigrations();
      dbLogger.info('Migrations executed successfully');
    } catch (error) {
      dbLogger.error(error, 'Error running migrations');
      throw error;
    }
  }

  /**
   * Revert last migration
   */
  public static async revertLastMigration(): Promise<void> {
    try {
      const dataSource = DatabaseManager.getDataSource();
      await dataSource.undoLastMigration();
      dbLogger.info('Last migration reverted successfully');
    } catch (error) {
      dbLogger.error(error, 'Error reverting last migration');
      throw error;
    }
  }

  /**
   * Synchronize database schema (use with caution in production)
   * @param dropBeforeSync Whether to drop the database before sync
   */
  public static async synchronize(dropBeforeSync: boolean = false): Promise<void> {
    try {
      const dataSource = DatabaseManager.getDataSource();

      if (dropBeforeSync) {
        dbLogger.warn('Dropping database schema before sync');
        await dataSource.dropDatabase();
      }

      await dataSource.synchronize();
      dbLogger.info('Database schema synchronized successfully');
    } catch (error) {
      dbLogger.error(error, 'Error synchronizing database schema');
      throw error;
    }
  }

  /**
   * Close db connection.
   */
  public static async close(): Promise<void> {
    if (DatabaseManager.dataSource?.isInitialized) {
      await DatabaseManager.dataSource.destroy();
      dbLogger.info('Database connection closed');
    }
  }

  /**
   * Creates db directory if it does not exist.
   */
  private static ensureDatabaseDirectory(): void {
    const dbDir = fileSystemService.getExternalPath('resources/db/');
    if (!fileSystemService.existsSync(dbDir)) {
      fileSystemService.createFolder(dbDir);
    }
  }

  /**
   * Drops the Song columns of the removed karaoke feature. `ALTER TABLE ... DROP COLUMN` keeps
   * every other column and row untouched, and it is skipped once the columns are gone.
   */
  private static async addMetadataColumns(): Promise<void> {
    const dataSource = DatabaseManager.dataSource;
    if (!dataSource) {
      return;
    }

    const added = {
      Album: {
        metadata_fetched_at: 'varchar',
        international_names_at: 'varchar',
        file_tags: 'text',
        embedded_cover_hash: 'varchar',
      },
      Song: {
        original_title: 'varchar',
        live_version_order: 'text',
        audio_quality: 'varchar',
        file_size: 'integer',
        file_tags: 'text',
      },
      Video: { file_size: 'integer', file_modified_at: 'integer' },
      Artist: { description: 'text', image_src: 'text', metadata_fetched_at: 'varchar' },
    };

    const qr = dataSource.createQueryRunner();
    await qr.connect();
    try {
      for (const [table, wanted] of Object.entries(added)) {
        const columns: string[] = (await qr.query(`PRAGMA table_info("${table}")`)).map(
          (r: { name: string }) => r.name,
        );
        // A new database: the synchronization creates the whole table
        if (columns.length === 0) continue;

        for (const [column, type] of Object.entries(wanted)) {
          if (!columns.includes(column)) {
            await qr.query(`ALTER TABLE "${table}" ADD COLUMN "${column}" ${type}`);
            dbLogger.info({ table, column }, 'Added column');
          }
        }
      }
    } finally {
      await qr.release();
    }
  }

  private static async dropRemovedSongColumns(): Promise<void> {
    const dataSource = DatabaseManager.dataSource;
    if (!dataSource) {
      return;
    }

    const qr = dataSource.createQueryRunner();
    await qr.connect();
    try {
      const columns: string[] = (await qr.query(`PRAGMA table_info("Song")`)).map(
        (r: { name: string }) => r.name,
      );

      for (const column of ['vocals_file_src', 'instrumental_file_src']) {
        if (columns.includes(column)) {
          await qr.query(`ALTER TABLE "Song" DROP COLUMN "${column}"`);
          dbLogger.info({ column }, 'Dropped removed Song column');
        }
      }
    } finally {
      await qr.release();
    }
  }

  /**
   * One-time migration: populates the new collection_id / collection_order columns
   * on Movie, Series and Album from the legacy CollectionMovie / CollectionSeries /
   * CollectionAlbum junction tables. Only updates rows where collection_id IS NULL
   * so it is safe to run on every startup — it is a no-op once already migrated.
   * The junction tables are left in place (TypeORM never drops them) and can be
   * dropped manually once you are confident the migration succeeded.
   */
  private static async migrateCollectionFKs(): Promise<void> {
    const dataSource = DatabaseManager.dataSource;
    if (!dataSource) {
      return;
    }

    const qr = dataSource.createQueryRunner();
    await qr.connect();
    try {
      const tableNames: string[] = (
        await qr.query(`SELECT name FROM sqlite_master WHERE type='table'`)
      ).map((r: { name: string }) => r.name);

      if (tableNames.includes('collection_movie')) {
        await qr.query(`
          UPDATE movie
          SET collection_id    = (SELECT collection_id  FROM collection_movie cm WHERE cm.movie_id = movie.id LIMIT 1),
              collection_order = COALESCE((SELECT custom_order FROM collection_movie cm WHERE cm.movie_id = movie.id LIMIT 1), 0)
          WHERE collection_id IS NULL
            AND EXISTS (SELECT 1 FROM collection_movie cm WHERE cm.movie_id = movie.id)
        `);
        dbLogger.info('Migrated movie collection FKs from CollectionMovie junction table');
      }

      if (tableNames.includes('collection_series')) {
        await qr.query(`
          UPDATE series
          SET collection_id    = (SELECT collection_id  FROM collection_series cs WHERE cs.series_id = series.id LIMIT 1),
              collection_order = COALESCE((SELECT custom_order FROM collection_series cs WHERE cs.series_id = series.id LIMIT 1), 0)
          WHERE collection_id IS NULL
            AND EXISTS (SELECT 1 FROM collection_series cs WHERE cs.series_id = series.id)
        `);
        dbLogger.info('Migrated series collection FKs from CollectionSeries junction table');
      }

      if (tableNames.includes('collection_album')) {
        await qr.query(`
          UPDATE album
          SET collection_id    = (SELECT collection_id  FROM collection_album ca WHERE ca.album_id = album.id LIMIT 1),
              collection_order = COALESCE((SELECT custom_order FROM collection_album ca WHERE ca.album_id = album.id LIMIT 1), 0)
          WHERE collection_id IS NULL
            AND EXISTS (SELECT 1 FROM collection_album ca WHERE ca.album_id = album.id)
        `);
        dbLogger.info('Migrated album collection FKs from CollectionAlbum junction table');
      }
    } catch (error) {
      dbLogger.error(error, 'Error during collection FK migration — existing data is unaffected');
    } finally {
      await qr.release();
    }
  }
}
