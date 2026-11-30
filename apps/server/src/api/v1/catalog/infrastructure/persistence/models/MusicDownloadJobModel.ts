import { BaseEntity, BeforeInsert, Column, Entity, Index, PrimaryColumn } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';

/** A catalog track being added to a library (kept across restarts) */
@Entity({ name: 'MusicDownloadJob' })
@Index(['state', 'createdAt'])
export class MusicDownloadJobModel extends BaseEntity {
  @PrimaryColumn({ type: 'varchar', nullable: false })
  id!: string;

  @Column({ type: 'varchar', nullable: false })
  userId!: string;

  @Index()
  @Column({ type: 'varchar', nullable: false })
  catalogTrackId!: string;

  @Column({ type: 'varchar', nullable: true })
  catalogAlbumId!: string | null;

  @Column({ type: 'varchar', nullable: false })
  libraryId!: string;

  @Column({ type: 'varchar', nullable: false, default: 'queued' })
  state!: string;

  @Column({ type: 'varchar', nullable: false, default: '' })
  title!: string;

  @Column({ type: 'varchar', nullable: false, default: '' })
  artist!: string;

  @Column({ type: 'varchar', nullable: false, default: '' })
  album!: string;

  @Column({ type: 'varchar', nullable: true })
  coverUrl!: string | null;

  @Column({ type: 'text', nullable: true })
  error!: string | null;

  /** File written in the library */
  @Column({ type: 'text', nullable: true })
  filePath!: string | null;

  @Column({ type: 'varchar', nullable: true })
  songId!: string | null;

  /** Playlist to add the song to once it is imported */
  @Column({ type: 'varchar', nullable: true })
  addToPlaylistId!: string | null;

  @Column({ type: 'integer', nullable: false })
  createdAt!: number;

  @Column({ type: 'integer', nullable: false })
  updatedAt!: number;

  @BeforeInsert()
  generateId() {
    if (!this.id) this.id = uuidv4();
    const now = Date.now();
    if (!this.createdAt) this.createdAt = now;
    if (!this.updatedAt) this.updatedAt = now;
  }
}
