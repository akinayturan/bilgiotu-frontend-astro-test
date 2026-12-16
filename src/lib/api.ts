import { API_ORIGIN, SITE_KEY } from './config';
import type {
  PageDto,
  Pagination,
  PostDto,
  PublicCategoryDto,
  PublicCommentDto,
  PublicTagDto,
} from './types';

const BASE = `${API_ORIGIN}/api/sites/${encodeURIComponent(SITE_KEY)}`;

/**
 * Fetches JSON from the published Bilgiotu API. Any failure (network error,
 * non-2xx status, unknown site key) throws and therefore fails the build —
 * a failed build must never replace a working deployment with empty content.
 */
async function fetchJson<T>(path: string, timeoutMs = 300_000): Promise<T> {
  const url = `${BASE}${path}`;
  let response: Response;
  try {
    response = await fetch(url, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: { accept: 'application/json' },
      cache: 'no-store',
    });
  } catch (error) {
    throw new Error(`Bilgiotu API'ye ulaşılamadı: ${url} (${error instanceof Error ? error.message : error})`);
  }
  if (!response.ok) {
    throw new Error(`Bilgiotu API hatası: HTTP ${response.status} ${response.statusText} — ${url}`);
  }
  try {
    return (await response.json()) as T;
  } catch (error) {
    throw new Error(`Bilgiotu API geçersiz JSON döndürdü: ${url} (${error instanceof Error ? error.message : error})`);
  }
}

export interface PostsQuery {
  category?: string;
  tag?: string;
  page?: number;
  itemPerPage?: number;
  includeContent?: boolean;
}

export function fetchPosts(query: PostsQuery = {}): Promise<Pagination<PostDto>> {
  const params = new URLSearchParams();
  if (query.category) params.set('category', query.category);
  if (query.tag) params.set('tag', query.tag);
  if (query.page) params.set('page', String(query.page));
  if (query.itemPerPage) params.set('itemPerPage', String(query.itemPerPage));
  if (query.includeContent) params.set('includeContent', 'true');
  const suffix = params.size > 0 ? `?${params.toString()}` : '';
  return fetchJson<Pagination<PostDto>>(`/posts${suffix}`);
}

/** All published pages, including noindex ones (so their URLs keep working). */
export function fetchAllPages(): Promise<PageDto[]> {
  return fetchJson<Pagination<PageDto>>('/pages?itemPerPage=-1&includeContent=true&includeNoindex=true')
    .then((page) => page.data);
}

export function fetchCategories(): Promise<PublicCategoryDto[]> {
  return fetchJson<PublicCategoryDto[]>('/categories');
}

export function fetchTags(): Promise<PublicTagDto[]> {
  return fetchJson<PublicTagDto[]>('/tags');
}

// ---------------------------------------------------------------------------
// Build-scoped caches: every content collection is fetched at most once per
// build regardless of how many routes need it.
// ---------------------------------------------------------------------------

let allPostsWithContent: Promise<PostDto[]> | null = null;

/**
 * Every publicly visible post with full content, newest first. Throws when the
 * API returns no posts: an empty site is treated as a failed fetch so the
 * production build aborts instead of publishing an empty deployment.
 */
export function allPosts(): Promise<PostDto[]> {
  allPostsWithContent ??= fetchPosts({ itemPerPage: -1, includeContent: true }).then((page) => {
    if (page.data.length === 0) {
      throw new Error(
        'Bilgiotu API hiç yayımlanmış yazı döndürmedi. API ayaktaysa ve site doğruysa bu beklenmeyen bir durumdur; üretim derlemesi boş içerikle devam etmez.',
      );
    }
    return page.data;
  });
  return allPostsWithContent;
}

let allPages: Promise<PageDto[]> | null = null;

export function pages(): Promise<PageDto[]> {
  allPages ??= fetchAllPages().then((items) => {
    // Pages list does not attach SEO metadata; fetch each by slug to obtain
    // robots/canonical metadata (only ~18 records).
    return Promise.all(
      items.map((page) =>
        fetchJson<PageDto>(`/pages/by?slug=${encodeURIComponent(page.slug)}`).catch(() => page),
      ),
    );
  });
  return allPages;
}

let categories: Promise<PublicCategoryDto[]> | null = null;

export function categoryList(): Promise<PublicCategoryDto[]> {
  categories ??= fetchCategories();
  return categories;
}

let tags: Promise<PublicTagDto[]> | null = null;

export function tagList(): Promise<PublicTagDto[]> {
  tags ??= fetchTags();
  return tags;
}

// ---------------------------------------------------------------------------
// Comments
// ---------------------------------------------------------------------------

let commentsByPost: Promise<Map<number, PublicCommentDto[]>> | null = null;

/**
 * All publicly visible comments of the site (approved, type "comment", on
 * published posts) grouped by post id, oldest first. An empty result is fine
 * (a site may have no comments); an API error still fails the build.
 */
export function commentsByPostId(): Promise<Map<number, PublicCommentDto[]>> {
  commentsByPost ??= fetchJson<Pagination<PublicCommentDto>>('/comments?itemPerPage=-1').then((page) => {
    const grouped = new Map<number, PublicCommentDto[]>();
    for (const comment of page.data) {
      const list = grouped.get(comment.postId);
      if (list) {
        list.push(comment);
      } else {
        grouped.set(comment.postId, [comment]);
      }
    }
    return grouped;
  });
  return commentsByPost;
}
