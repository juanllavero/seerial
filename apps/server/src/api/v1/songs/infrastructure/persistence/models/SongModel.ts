import type { AudioQuality, SongFileTags } from '@seerial/domain';
import {
  BaseEntity,
  BeforeInsert,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryColumn,
} from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { AlbumModel } from '@/api/v1/albums/infrastructure/persistence/models/AlbumModel';
import { PlayListItemModel } from '@/api/v1/playlists/infrastructure/persistence/models/PlayListItemModel';

@Entity({ name: 'Song' })
export class SongModel extends BaseEntity {
  @PrimaryColumn({ type: 'varchar', nullable: false })
  id!: string;

  @Column({ type: 'varchar', nullable: false })
  fileSrc!: string;

  @Column({ type: 'varchar', nullable: true })
  albumId!: string | null;

  @Column({ type: 'varchar', nullable: false, default: '' })
  title!: string;

  @Column({ type: 'varchar', nullable: true })
  originalTitle?: string | null;

  // Order an admin gave to the live versions of the song (see `liveVersionOrder.ts`). Only read
  // when those are listed
  @Column({ type: 'simple-json', nullable: true, select: false })
  liveVersionOrder?: string[] | null;

  @Column({ type: 'integer', nullable: false, default: 0 })
  duration!: number;

  @Column({
    type: 'integer',
    nullable: false,
    default: 0,
  })
  trackNumber!: number;

  @Column({ type: 'integer', nullable: false, default: 0 })
  discNumber!: number;

  @Column({ type: 'boolean', nullable: true })
  hasDolbyAtmos!: boolean;

  // Quality of the original file. Null for songs scanned before it was stored
  @Column({ type: 'varchar', nullable: true })
  audioQuality!: AudioQuality | null;

  // Picture embedded in the file, only for songs without album ('' when it has none)
  @Column({ type: 'varchar', nullable: true })
  coverSrc!: string | null;

  // Dolby Atmos version of the song (name.atmos.ext), only when the original is not Atmos
  @Column({ type: 'varchar', nullable: true })
  atmosFileSrc!: string | null;

  // dB (<= 0) to apply to the original so it is as loud as its Atmos version
  @Column({ type: 'float', nullable: true })
  atmosMatchGainDb!: number | null;

  // Integrated loudness (LUFS) of a plain song, measured when volume normalization is on
  @Column({ type: 'float', nullable: true })
  loudnessLufs!: number | null;

  // dB (<= 0) that brings a plain song to the server's target loudness
  @Column({ type: 'float', nullable: true })
  volumeGainDb!: number | null;

  // Modification time (ms) of the original file the last time it was analyzed.
  // Null for songs scanned before it was tracked, which forces a re-analysis.
  @Column({ type: 'integer', nullable: true })
  fileModifiedAt!: number | null;

  // Size (bytes) of the original file the last time it was analyzed: with the time above, it
  // recognizes the file when it is renamed
  @Column({ type: 'integer', nullable: true })
  fileSize!: number | null;

  // The tags of the file the last time they were read, to tell a change of the file apart from
  // an edit of the user
  @Column({ type: 'simple-json', nullable: true })
  fileTags!: SongFileTags | null;

  // Year from the file's date tag: '' when it has none, null when it was never read
  @Column({ type: 'varchar', nullable: true })
  year!: string | null;

  @Column({ type: 'varchar', nullable: false, default: '' })
  codec!: string;

  @Column({ type: 'simple-json', nullable: false, default: '[]' })
  composers!: string[];

  @Column({ type: 'simple-json', nullable: false, default: '[]' })
  artists!: string[];

  @ManyToOne(() => AlbumModel, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'album_id' })
  album!: AlbumModel | null;

  @OneToMany(
    () => PlayListItemModel,
    (item) => item.song,
  )
  playListItems!: PlayListItemModel[];

  // Lifecycle hooks
  @BeforeInsert()
  generateId() {
    if (!this.id) {
      this.id = uuidv4().split('-')[0];
    }
  }
}
