# OG 이미지 글꼴

`src/app/opengraph-image.tsx` 만 쓴다(빌드 때 한 번 그려 정적 파일이 된다 — 브라우저로 가지 않는다).
OG 렌더러(satori)는 woff2 를 못 읽어서, 사이트가 쓰는 woff2 조각 대신 Pretendard 정식 배포본에서 woff 로 따로 잘라 둔다.

- `Pretendard-Regular.og.woff` — ASCII + `·—–…‘’“”` + KS X 1001 한글 2,350자
- `Pretendard-Bold.og.woff` — ASCII + 위 문장부호

KS X 1001 밖의 한글(예: 똠, 햏)을 OG 문구에 쓰면 빈 칸이 된다 — 그땐 글자를 더해 다시 자른다:

```sh
# Pretendard v1.3.9 배포본(https://github.com/orioncactus/pretendard/releases) 의 public/static/*.otf 에서, fonttools 4.69
pyftsubset Pretendard-Regular.otf --text-file=ko.txt    --flavor=woff --layout-features='kern,liga' --output-file=Pretendard-Regular.og.woff
pyftsubset Pretendard-Bold.otf    --text-file=latin.txt --flavor=woff --layout-features='kern,liga' --output-file=Pretendard-Bold.og.woff
# ko.txt = latin.txt + bytes(0xB0A1..0xC8FE).decode('euc-kr') 의 한글, latin.txt = chr(0x20..0x7E) + '·—–…‘’“”'
```

라이선스: SIL Open Font License 1.1 — `OFL.txt`.
