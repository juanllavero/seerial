import { BaseEntity, BeforeInsert, Column, Entity, Index, PrimaryColumn } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';

/** A song a user listened to (sent by the mobile client), for history and recommendations */
@Entity({ name: 'PlayEvent' })
@Index(['userId', 'playedAt'])
export class PlayEventModel extends BaseEntity {
  @PrimaryColumn({ type: 'varchar', nullable: false })
  id!: string;

  @Column({ type: 'varchar', nullable: false })
  userId!: string;

  /** Library song, when it was played from the library */
  @Column({ type: 'varchar', nullable: true })
  songId!: string | null;

  /** Catalog track, when it was streamed from the public catalog */
  @Column({ type: 'varchar', nullable: true })
  catalogTrackId!: string | null;

  /** ms since epoch */
  @Column({ type: 'integer', nullable: false })
  playedAt!: number;

  @Column({ type: 'integer', nullable: false, default: 0 })
  playedMs!: number;

  @Column({ type: 'boolean', nullable: false, default: false })
  completed!: boolean;

  @Column({ type: 'varchar', nullable: true })
  contextType!: string | null;

  @Column({ type: 'varchar', nullable: true })
  contextId!: string | null;

  /** Title, subtitle and image of the context when it was played (`PlayContext`) */
  @Column({ type: 'simple-json', nullable: true })
  context!: Record<string, unknown> | null;

  /** Artists of the song, to find the favourite artists without joins */
  @Column({ type: 'simple-json', nullable: false, default: '[]' })
  artists!: string[];

  @BeforeInsert()
  generateId() {
    if (!this.id) {
      this.id = uuidv4();
    }
  }
}
