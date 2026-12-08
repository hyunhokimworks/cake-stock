// 기본 케이크 목록. 매장에서 [설정 → 케이크 목록]으로 추가·수정·숨김·사진 등록한다.
// 출처: 투썸플레이스 공식 홈페이지 '신제품 소식'(2026-11-11, 11-19, 12-01), 가격은 확인된 것만 넣음.
// cat: whole(홀케이크) / slice(조각) / season(시즌 한정)
window.SEED_CAKES = [
  // 2026 홀리데이 시즌 (공식 발표 9종)
  { id: 'cream-top-scs',     name: '크림탑 스초생',          cat: 'season', price: 42000 },
  { id: 'padding-bear',      name: '패딩 베어',              cat: 'season', price: null },
  { id: 'strawberry-sled',   name: '스트로베리 썰매',        cat: 'season', price: null },
  { id: 'winter-snowman',    name: '윈터 스노우맨',          cat: 'season', price: null },
  { id: 'winter-deep-choco', name: '윈터 딥 쇼콜라',         cat: 'season', price: null },
  { id: 'winter-red-berry',  name: '윈터 레드 베리',         cat: 'season', price: null },
  { id: 'strawberry-yogurt-tree', name: '스트로베리 요거트 트리', cat: 'season', price: null },
  { id: 'brownie-rudolph',   name: '브라우니 루돌프',        cat: 'season', price: null },
  { id: 'white-snow',        name: '화이트 스노우 생크림',   cat: 'season', price: null },
  // 상시 홀케이크 (매장 판매 목록에 맞게 수정 필요)
  { id: 'scs',               name: '스초생 (스트로베리 초콜릿 생크림)', cat: 'whole', price: 39000 },
  { id: 'classic-gateau',    name: '클래식 가토 쇼콜라',     cat: 'whole', price: 40000 },
  { id: 'strawberry-cream',  name: '딸기 생크림',            cat: 'whole', price: 36000 },
  { id: 'tiramisu',          name: '마스카포네 티라미수',    cat: 'whole', price: null },
  { id: 'red-velvet',        name: '레드벨벳',               cat: 'whole', price: null },
  { id: 'ny-cheese',         name: '뉴욕 치즈',              cat: 'whole', price: null },
  // 조각 케이크
  { id: 'scs-slice',         name: '스초생 조각',            cat: 'slice', price: null },
  { id: 'tiramisu-slice',    name: '티라미수 조각',          cat: 'slice', price: null },
  { id: 'cheese-slice',      name: '치즈케이크 조각',        cat: 'slice', price: null },
];
