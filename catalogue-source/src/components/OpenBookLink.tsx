'use client';

import { withBase } from '@/lib/base';
import styles from './PlainCatalogue.module.css';

/**
 * The way back into the book.
 *
 * The book steps aside whenever the reader has chosen the plain catalogue, or
 * has already started reading it while the book's code was still downloading.
 * Both of those are deliberate, and both need an obvious way to change your
 * mind — otherwise the enhancement is unreachable for the rest of the session.
 */
export function OpenBookLink() {
  return (
    <button
      type="button"
      className={styles.bookLink}
      onClick={() => {
        try {
          sessionStorage.removeItem('woodlark.plain');
        } catch {
          /* private mode */
        }
        window.scrollTo({ top: 0 });
        // withBase() so this returns to the app root under a sub-path, not the
        // host site's root. A trailing slash matches the exported directory.
        window.location.href = `${withBase('/')}`;
        window.location.reload();
      }}
    >
      Read it as a book
    </button>
  );
}
