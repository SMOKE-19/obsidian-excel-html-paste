# Excel HTML Paste

[English](README.md)

Excel에서 복사한 표를 Obsidian 문서에 관리형 asset으로 붙여넣는 Obsidian 플러그인입니다. 클립보드의 `text/html`과 `image/png`를 읽어 vault 안에 저장하고, 문서에는 asset을 가리키는 코드블럭을 삽입합니다.

## 빠른 시작

- 이 소스는 별도 실행 파일 없이 동작합니다. [GitHub Releases](https://github.com/SMOKE-19/obsidian-excel-html-paste/releases/latest)에서 설치할 때는 해당 버전의 안내를 따르세요. v1.2.0까지는 두 종류의 ZIP이 제공됩니다.
- [Windows 설치 방법](#설치-방법)을 따라 설치한 뒤 [Excel → Obsidian → Excel 사용 흐름](#사용-흐름)을 따라 해 보세요.

## 주요 기능

- 편집기 우클릭 메뉴의 `Excel 표(HTML) 붙여넣기` 명령 제공
- Excel HTML 원본을 `table.html`로 저장
- 클립보드 이미지가 있으면 `table.png` 미리보기로 저장
- 검색용 Markdown 인덱스 `table.search.md` 생성
- 읽기 모드에서 `excel-html-asset` 코드블럭을 이미지 미리보기로 렌더링
- 렌더링된 asset의 `HTML` 버튼으로 원본 HTML을 서식 포함 클립보드에 복사
- 렌더링된 asset 우클릭 메뉴에서 이력 보관 교체, 완전 교체, 삭제 지원
- Windows에서는 Excel의 서식 정보가 포함된 HTML을 요청하고, 다시 복사할 때 HTML과 일반 텍스트를 함께 제공

## 왜 Markdown 표로 변환하지 않나요?

이 플러그인은 Excel-to-Markdown 변환 플러그인을 대체하려는 도구가 아닙니다. Markdown 편집성보다 Excel의 시각적 서식 보존이 더 중요한 경우를 위해 설계했습니다.

다음과 같은 경우에 이 플러그인이 잘 맞습니다.

- 표에 병합 셀이 포함된 경우
- 색상, 테두리, 열 너비, 배치 자체가 중요한 의미를 가지는 경우
- 표가 너무 넓거나 복잡해서 Markdown 표로 편집하기 불편한 경우
- Excel HTML 원본 표현을 vault asset으로 보관하고 싶은 경우
- 생성된 `table.search.md` 보조 파일을 통해 Obsidian 검색도 함께 사용하고 싶은 경우

편집 가능한 Markdown 표가 필요하다면 Excel-to-Markdown 플러그인이 더 적합합니다. 시각적 미리보기와 HTML 원본 보존이 중요하다면 이 플러그인이 의도한 사용처입니다.

## Windows에서 서식 보존

클립보드를 읽을 때 Excel의 스타일이 제거되지 않도록 원본 HTML을 요청합니다. 구형 Obsidian 설치본에서는 일반 읽기로 동작해 서식 일부가 사라질 수 있습니다. 이 경우 최신 데스크톱 설치 프로그램으로 업데이트하세요. 노트에는 원본 HTML을 직접 실행하지 않고 이미지 미리보기를 표시합니다. 저장한 HTML에는 로컬 파일 경로나 외부 참조가 포함될 수 있으므로 공유 전 확인하세요.

HTML은 통합 문서 백업이 아닙니다. 수식, 표시 자릿수 밖의 값, 숫자를 기호로 표시하는 사용자 지정 형식, 행 높이와 열 너비 등은 원본과 달라질 수 있습니다. 정확한 수치가 필요하면 원본 `.xlsx`를 보관하세요. 이전에 서식이 빠진 채 저장된 표는 Excel에서 다시 복사한 후 교체하세요.

## 사용 흐름

![Excel에서 복사한 서식 있는 표를 Obsidian에 넣고 다시 Excel로 붙여넣는 Windows 시연](docs/media/excel-round-trip-autofit.gif)

Excel에서 표 범위를 선택하고 **Ctrl+C**로 복사한 뒤 Obsidian 편집기에서 우클릭하고 `Excel 표(HTML) 붙여넣기`를 선택합니다. 노트에 표가 나타난 뒤 보기 모드를 전환합니다.

플러그인은 Obsidian의 `파일 및 링크 → 첨부 파일 폴더 경로`가 설정되어 있으면 해당 폴더 아래에 asset 폴더를 만들고, 현재 문서에는 코드블럭을 삽입합니다. 첨부 파일 폴더가 지정되지 않았거나 경로를 확인할 수 없으면 기존 기본 경로를 사용합니다.

```text
{첨부 파일 폴더}/excel-paste/{id}/
  meta.json
  table.html
  table.png
  table.search.md
```

기본 폴백 경로는 `assets/excel-paste/{id}/`입니다.

빈 줄이나 내용이 없는 목록 항목에서는 현재 줄부터 표를 삽입합니다. 글 뒤에 붙이면 표는 같은 목록 항목의 다음 줄에 놓입니다. 표 다음 줄에도 들여쓰기가 유지됩니다. 목록 밖의 들여쓰기는 `indent:`에 너비를 기록해 탭이나 공백 네 칸 이상도 일반 코드로 바뀌지 않고 미리보기에 반영됩니다.

문서에는 다음 형태의 코드블럭이 들어갑니다.

````markdown
```excel-html-asset
path: assets/excel-paste/{id}/meta.json
```
````

**읽기 모드**로 전환하면 표 미리보기가 나타납니다. 미리보기의 **HTML**을 누른 뒤 Excel에서 대상 셀을 선택하고 **Ctrl+V**로 붙여넣습니다. 클립보드에 이미지가 없으면 Obsidian이 HTML만 저장되었다는 안내와 **HTML** 복사 버튼을 표시합니다.

Windows 시연에는 `with-helper` ZIP을 사용했습니다. 예제 표의 병합 제목 셀, 채우기 색상, 테두리는 Excel에 다시 붙여넣은 뒤에도 보입니다. 대상 시트의 열 너비는 원본과 다를 수 있습니다. 붙여넣은 열을 선택한 뒤 열 머리글의 경계를 두 번 클릭하면 내용에 맞게 조정할 수 있습니다.

## 기존 표 들여쓰기 일괄 복구

명령 팔레트(`Ctrl+P` / `Cmd+P`)에서 **보관함 Excel 표 들여쓰기 일괄 복구**를 실행합니다. 유효한 관리 대상 `meta.json`과 코드 블록 색인이 있는 이전 형식의 표만 검토합니다. 문서 끝이나 예제 코드 안의 표는 제외합니다.

1. 기본 선택은 없습니다. **복구 가능 항목 전체 선택**은 모든 페이지에서 빈 목록 기호와 그 들여쓰기로 바로 이어지는 본문 사이의 표만 선택합니다. 앞뒤 목록 기호만 일치하는 등 **불확실**한 표는 사유와 변경 전후를 보고 목록 안에 있어야 하는 경우에만 직접 체크하세요. 일괄 선택·해제는 이 체크를 바꾸지 않습니다.
2. **백업 후 선택 복구**를 눌러야 노트가 변경됩니다. 미리보기 이후 수정된 노트와 백업을 검증하지 못한 노트는 건너뜁니다. 창을 닫으면 남은 작업이 중단되며 이미 저장된 노트는 유지됩니다.
3. 결과 창에서 저장한 노트 수와 백업 경로를 확인합니다. 원본은 보관함의 숨김 폴더 `.excel-html-paste-backups/<실행 ID>/<원래 경로>.md.bak`에 보관됩니다. 되돌리려면 해당 노트를 닫고 이후 변경 사항을 따로 보관한 뒤, 백업 파일을 원래 위치에 `.bak` 없이 복사합니다. 백업에는 노트 전문이 포함되며 자동 삭제되지 않습니다.

## Asset 관리

렌더링된 Excel asset 위에서 우클릭하면 다음 작업을 할 수 있습니다.

- `이력 남기고 Excel 표(HTML) 교체`: 기존 `table.html`, `table.png`, `table.search.md`, `meta.json`을 timestamp가 붙은 파일명으로 보관한 뒤 새 클립보드 내용으로 교체합니다.
- `Excel 표(HTML) 완전 교체`: 기존 활성 파일을 새 클립보드 내용으로 덮어쓰고, 이전 이력 파일을 삭제합니다.
- `Excel asset 삭제`: 문서의 코드블럭과 연결된 asset 폴더를 함께 삭제합니다.

교체 중 오류가 나면 가능한 범위에서 이전 파일을 복원하도록 rollback 처리가 들어 있습니다.

## 프로젝트 구조

- `main.ts`: Obsidian 플러그인 진입점, 클립보드 처리, asset 생성/렌더링/교체/삭제 로직
- `styles.css`: 렌더링된 Excel 이미지, HTML 복사 버튼, 오류/fallback 표시 스타일
- `manifest.json`: Obsidian 플러그인 메타데이터
- `esbuild.config.mjs`: `main.ts`를 `main.js`로 번들링하는 설정
- `.github/workflows/build-plugin.yml`: GitHub Actions에서 배포 산출물을 만들고 태그 Release에 첨부
- `excel-clipboard.ts`: Excel 서식 읽기 및 클립보드용 HTML 구성

## 빌드

의존성을 설치합니다.

```bash
npm install
```

플러그인 JavaScript를 빌드합니다.

```bash
npm run build
```

`main.js`는 생성된 번들 파일입니다. Git에는 커밋하지 않고, GitHub Actions가 Release 산출물로 생성합니다.

## 설치 방법

1. Windows 설치 파일을 내려받아 실행하고, Obsidian에서 로컬 보관함을 열거나 만듭니다. [Obsidian 다운로드](https://obsidian.md/download)
2. 플러그인 ZIP을 내려받아 파일 탐색기에서 **압축 풀기**를 실행합니다. [Excel HTML Paste Releases](https://github.com/SMOKE-19/obsidian-excel-html-paste/releases/latest)
3. 압축을 푼 `excel-html-paste` 폴더를 보관함의 `.obsidian/plugins/`에 복사합니다. `plugins` 폴더가 없으면 만듭니다.
4. Obsidian의 **설정 → 커뮤니티 플러그인**에서 사용을 허용하고, **설치된 플러그인** 목록에서 **Excel HTML Paste**를 켭니다. 목록에 나타나지 않으면 새로고침합니다.

단일 ZIP의 설치 구조입니다.

```text
.obsidian/plugins/excel-html-paste/
  manifest.json
  main.js
  styles.css
```

업데이트 후 이전 버전의 `bin/` 안에 남은 클립보드 실행 파일은 사용하지 않습니다. 이전 버전으로 되돌릴 계획이 없다면 해당 실행 파일만 삭제해도 됩니다.

## 동작 메모

- 플러그인은 Desktop 전용입니다.
- 플러그인 UI는 기본적으로 영어를 사용하고, Obsidian 언어가 `ko`로 시작하면 메뉴, Notice, 확인창, 플러그인 렌더링 오류가 한국어로 표시됩니다.
- 클립보드에 `text/html`이 없으면 붙여넣기를 중단합니다.
- 클립보드에 이미지가 없으면 HTML 원본과 검색용 Markdown만 저장합니다.
- 생성되는 asset은 Obsidian의 `attachmentFolderPath` 설정을 해석한 폴더의 `excel-paste/` 아래에 저장됩니다. `/`는 Vault 루트, `./`는 현재 문서 폴더, `./attachments`는 현재 문서 폴더 아래의 `attachments`를 뜻합니다. 설정을 읽을 수 없거나 경로가 안전하지 않은 경우에만 기존 `assets/excel-paste/`로 폴백합니다.
- `.assets`처럼 점으로 시작하는 숨김 폴더도 저장, 렌더링, HTML 복사, 교체, 삭제에 사용할 수 있습니다. 플러그인은 이 경로의 파일을 Adapter API로 직접 처리하지만, Obsidian 검색 인덱스에서는 제외될 수 있습니다.
- `table.search.md`는 Obsidian 검색에 걸리도록 HTML table 내용을 Markdown table 형태로 변환한 보조 파일입니다.
