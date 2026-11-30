import { BaseEntity, Column, Entity, PrimaryColumn } from 'typeorm';

/** YouTube video chosen as the audio of a catalog track (shared by every user of the server) */
@Entity({ name: 'ExternalSource' })
export class ExternalSourceModel extends BaseEntity {
  @PrimaryColumn({ type: 'varchar', nullable: false })
  catalogTrackId!: string;

  @Column({ type: 'varchar', nullable: false })
  videoId!: string;

  @Column({ type: 'varchar', nullable: false, default: '' })
  title!: string;

  @Column({ type: 'varchar', nullable: false, default: '' })
  channel!: string;

  /** Seconds */
  @Column({ type: 'integer', nullable: false, default: 0 })
  duration!: number;

  @Column({ type: 'integer', nullable: false, default: 0 })
  score!: number;

  /** Chosen by a user ("wrong source"): never replaced automatically */
  @Column({ type: 'boolean', nullable: false, default: false })
  manual!: boolean;

  /** ms since epoch */
  @Column({ type: 'integer', nullable: false })
  resolvedAt!: number;
}
