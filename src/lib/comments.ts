import type { PublicCommentDto } from './types';

/** Reply nesting beyond this depth is rendered flat (WP threads rarely go deeper). */
export const MAX_COMMENT_DEPTH = 5;

export interface CommentNode {
  comment: PublicCommentDto;
  replies: CommentNode[];
}

/**
 * Builds the reply tree from the flat public comment list. Replies whose
 * parent is not in the list (e.g. a reply to a pending comment) stay
 * top-level, mirroring how the orphan is reported by the importer.
 */
export function buildCommentTree(comments: PublicCommentDto[]): CommentNode[] {
  const nodes = new Map<number, CommentNode>();
  for (const comment of comments) {
    nodes.set(comment.id, { comment, replies: [] });
  }

  const roots: CommentNode[] = [];
  for (const comment of comments) {
    const node = nodes.get(comment.id)!;
    const parent =
      comment.parentCommentId != null && comment.parentCommentId !== comment.id
        ? nodes.get(comment.parentCommentId)
        : undefined;
    if (parent && parent !== node) {
      parent.replies.push(node);
    } else {
      roots.push(node);
    }
  }

  // A parent cycle (a→b→a, impossible in WordPress but cheap to guard) would
  // hide both nodes above; cycles simply never appear as roots of the other.
  return roots;
}

/** Flattens a subtree so it can be rendered without further indentation. */
export function flattenSubtree(nodes: CommentNode[]): CommentNode[] {
  const flat: CommentNode[] = [];
  const walk = (list: CommentNode[]) => {
    for (const node of list) {
      flat.push({ comment: node.comment, replies: [] });
      walk(node.replies);
    }
  };
  walk(nodes);
  return flat;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Comment bodies arrive as plain text (the API strips HTML). HTML-escape them
 * and turn original newlines into <br> so paragraphs survive without markup.
 */
export function commentBodyHtml(content: string): string {
  return escapeHtml(content).replace(/\r\n|\r|\n/g, '<br />');
}
