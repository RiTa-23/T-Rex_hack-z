# fonts

画面の文字に使う書体。

## じゆうちょうフォント

| 項目         | 内容                                                               |
| ------------ | ------------------------------------------------------------------ |
| フォント名   | じゆうちょうフォント (Version 2.12)                                |
| 作者         | マルセ                                                             |
| サイト       | [よく飛ばない鳥](https://yokutobanaitori.web.fc2.com/)             |
| 利用の決まり | [ガイドライン](https://yokutobanaitori.web.fc2.com/guideline.html) |
| ファイル     | `jiyucho-kana.woff2`                                               |

`jiyucho-kana.woff2` は、配布されている `Jiyucho.ttf` から必要な字だけを取り出して WOFF2 にしたもの。
ガイドラインで、Web フォントとして使うためのサブセット化と WOFF への変換は自由とされている。

字形と、フォント名・著作権・バージョンの表記は元のままにしてある。
**これらを書き換えたファイルの配布は禁止されている**ので、作り直すときも変えない。

### 入っている字

| 範囲                                 | 内容                               |
| ------------------------------------ | ---------------------------------- |
| `U+0020-007E`                        | 半角の英数字と記号                 |
| `U+3000-30FF`                        | 句読点・かっこ・ひらがな・カタカナ |
| `U+FF01-FF5E`                        | 全角の英数字と記号                 |
| `U+2025-2026` `U+2605-2606` `U+266A` | `‥` `…` `★` `☆` `♪`                |

漢字は入っていない。入っていない字は、端末の書体で出る (`src/config.ts` の `FONT_FAMILY`)。

### 作り直し方

出す字を増やすときは、[配布ページ](https://yokutobanaitori.web.fc2.com/tegakifont.html) の
TrueType Edition から `Jiyucho.ttf` を取り出し、`--unicodes` に字を足して作り直す。
[fonttools](https://github.com/fonttools/fonttools) と brotli が要る (`pip install fonttools brotli`)。

```sh
pyftsubset Jiyucho.ttf \
  --unicodes="U+0020-007E,U+2025-2026,U+2605-2606,U+266A,U+3000-30FF,U+FF01-FF5E" \
  --layout-features='*' \
  --name-IDs='*' --name-languages='*' --name-legacy \
  --flavor=woff2 \
  --output-file=jiyucho-kana.woff2
```

`--name-IDs` `--name-languages` `--name-legacy` は、フォント名と著作権の表記を全部残すための指定。外さない。
