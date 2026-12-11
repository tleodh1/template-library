# REFINE 보고 자료실

주주사 Weekly, Monthly, 사업기획 자료를 검색하는 정적 홈페이지입니다. main에 반영하면 기존 Vercel 프로젝트에서 배포합니다.

## 파일 추가

인증이 필요한 보관함에 원본을 먼저 저장한 후 scripts/add_document.py에 파일, 보관함 ID, 분류, 기준일, 업무 설명과 자료실 열람키 파일 경로를 전달합니다. Python cryptography와 openpyxl, PDF 본문 추출에는 pdftotext가 필요합니다. 실행 결과 추가된 암호문과 reports/catalog.json을 한 커밋으로 반영합니다. 개인 키, 평문 목록, 원본 사내 파일은 저장소 밖에서 취급합니다. DRM 원본은 원래 보호 상태를 유지합니다.

## Weekly 갱신

reports/weekly.json의 reports에 보고일(date), 제목(title), 조사 기간(period), 출처가 있는 항목(items)을 기록합니다. 항목 필드는 category, text, source, url입니다. 동일 보고일은 갱신하고 과거 호는 유지합니다. 공개된 시장·정책 정보만 이 피드에 저장합니다. Monthly 메뉴는 주간 피드를 표시하지 않습니다.

## 열람

열람키로 자료 목록을 브라우저에서 복호화합니다. 검색과 분류는 기기에서 처리합니다. 원본 다운로드는 각 파일의 보관 계정 인증을 사용합니다. ‘잠그기’는 브라우저에 저장된 열람키를 지웁니다.

## 조직문화와 오픈토크런치

월별 대상자, 안건, 개별 담당자의 검토 결과와 자료 링크는 열람키로 암호화된 연간 색인에 보관합니다. 월별 참석 자료가 없으면 빈 달로 둡니다. 월별 파일의 다운로드 버튼은 암호화된 파일 조각을 기기에서 복호화합니다. 인력현황 원본과 압축 보관 자료는 원래 계정의 접근 권한을 사용합니다.

다음 달 자료가 들어오면 scripts/update_culture.py에 연월, 비공개 JSON 경로, --key-file을 전달합니다. people에는 name, team, registeredTeam, grade, source를, issues에는 title, topic, family, request, state, result, basis를 기재합니다. docs에는 정규화한 파일명(title), 대상자 또는 운영결과(sub), 보관함 ID(id), 검색할 문단(sections)을 기재합니다. 전달한 월의 해당 항목만 교체합니다. 사용자 원본과 열람키는 저장소에 올리지 않습니다.

선정 확정은 참석과 별도로 관리합니다. 확정 결과는 브라우저에 암호화해 저장하며, 명단 백업·복원으로 다른 기기에 옮길 수 있습니다.
