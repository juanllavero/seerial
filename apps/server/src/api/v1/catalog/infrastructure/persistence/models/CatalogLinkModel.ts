import { BaseEntity, Column, Entity, Index, PrimaryColumn } from 'typeorm';

/** Library song created from a catalog track ("Add to library") */
@Entity({ name: 'CatalogLink' })
export class CatalogLinkModel extends BaseEntity {
  @PrimaryColumn({ type: 'varchar', nullable: false })
  catalogTrackId!: string;

  @Index()
  @Column({ type: 'varchar', nullable: false })
  songId!: string;

  @Column({ type: 'varchar', nullable: true })
  catalogAlbumId!: string | null;

  @Column({ type: 'varchar', nullable: true })
  albumId!: string | null;
}
