/**
 * 開発用の機能 (/hid-test と /cheer?debug) を入れるか。vite.config.ts がビルド時に true / false へ置き換える。
 * 開発サーバーと、DEV_TOOLS=1 を付けたビルド (vp run deploy:dev) でだけ true。
 */
declare const __DEV_TOOLS__: boolean;
