import { cache } from 'mimarjs/cache'
import { listen } from 'mimarjs/events'
import { Comment } from 'app/models/comment'
import { Post } from 'app/models/post'

/**
 * The API's post list is cached by page (app/http/handlers/api/posts.ts), under a key that holds a version number.
 * Any write that changes what the list shows moves the version on, so every cached page is left behind at once.
 */
export const postListVersion = 'posts:list-version'

async function forgetPostList() {
    await cache.increment(postListVersion)
}

export const postCreated = listen(Post.created, forgetPostList)
export const postUpdated = listen(Post.updated, forgetPostList)
export const postDeleted = listen(Post.deleted, forgetPostList)
// The list shows each post's comment count.
export const commentCreated = listen(Comment.created, forgetPostList)
export const commentDeleted = listen(Comment.deleted, forgetPostList)
