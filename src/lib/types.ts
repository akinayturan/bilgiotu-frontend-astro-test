// DTO shapes returned by the AutoPress public site contract
// (GET /api/sites/{siteKey}/...). Only the fields this frontend consumes.

export interface MediaFileDto {
  id: number;
  fileName: string;
  publicUrl: string;
  contentType: string;
  altText?: string | null;
}

export interface SeoMetadataDto {
  id: number;
  languageCode: string;
  title?: string | null;
  description?: string | null;
  canonicalPath?: string | null;
  robots?: string | null;
  imageMediaFileId?: number | null;
  imageMediaFile?: MediaFileDto | null;
}

export interface CategoryRefDto {
  id: number;
  slug: string;
  titleTr?: string | null;
}

export interface TagRefDto {
  id: number;
  slug: string;
  name: string;
}

export interface PostDto {
  id: number;
  websiteId: number;
  slug: string;
  titleTr?: string | null;
  subtitleTr?: string | null;
  contentTr?: string | null;
  status: number;
  publishedAt?: string | null;
  updatedAt?: string | null;
  createdAt: string;
  seoMetadata: SeoMetadataDto[];
  featuredImage?: MediaFileDto | null;
  categories: CategoryRefDto[];
  tags: TagRefDto[];
}

export interface PageDto {
  id: number;
  websiteId: number;
  slug: string;
  titleTr?: string | null;
  contentTr?: string | null;
  status: number;
  publishedAt?: string | null;
  updatedAt?: string | null;
  createdAt: string;
  seoMetadata: SeoMetadataDto[];
  featuredImage?: MediaFileDto | null;
}

export interface PublicCategoryDto {
  id: number;
  slug: string;
  titleTr?: string | null;
  description?: string | null;
  parentSlug?: string | null;
  publishedPostCount: number;
}

export interface PublicTagDto {
  id: number;
  slug: string;
  name: string;
  publishedPostCount: number;
}

export interface Pagination<T> {
  currentPage: number;
  pageCount: number;
  itemCount: number;
  data: T[];
}

/**
 * An approved comment on a published post (GET /api/sites/{siteKey}/comments).
 * The API never returns email/IP and already strips HTML from `content`.
 */
export interface PublicCommentDto {
  id: number;
  postId: number;
  postSlug: string;
  parentCommentId?: number | null;
  authorName: string;
  content: string;
  publishedAt: string;
}
