// 기본 케이크 목록. 매장에서 [설정 → 케이크 목록]으로 추가·수정·숨김·사진 교체한다.
// 사진(img/): 투썸플레이스 공식 홈페이지 신제품 소식(2026-11-11·11-19·12-01) 보도 이미지와
//            시그니처 메뉴 페이지 이미지에서 케이크별로 잘라낸 것.
// 목록·가격 출처: 공식 홈페이지(홀리데이 9종·크초생 가격), 언론(스초생 39,000원), 그 밖은 2차 자료 → check: true
// cat: season(시즌 한정) / whole(홀케이크) / slice(조각·떠먹는)
window.SEED_CAKES = [
  // 2026 홀리데이 시즌 — 공식 발표 9종
  { id: 'cream-top-scs',     name: '크림탑 스초생(크초생)',  cat: 'season', price: 42000, img: 'img/cream-top-scs.jpg' },
  { id: 'padding-bear',      name: '패딩 베어',              cat: 'season', price: null,  img: 'img/padding-bear.jpg' },
  { id: 'strawberry-sled',   name: '스트로베리 썰매',        cat: 'season', price: null,  img: 'img/strawberry-sled.jpg' },
  { id: 'winter-snowman',    name: '윈터 스노우맨',          cat: 'season', price: null,  img: 'img/winter-snowman.jpg' },
  { id: 'winter-deep-choco', name: '윈터 딥 쇼콜라',         cat: 'season', price: null,  img: 'img/winter-deep-choco.jpg' },
  { id: 'winter-red-berry',  name: '윈터 레드 베리 (2단)',   cat: 'season', price: null,  img: 'img/winter-red-berry.jpg' },
  { id: 'strawberry-yogurt-tree', name: '스트로베리 요거트 트리', cat: 'season', price: null, img: 'img/strawberry-yogurt-tree.jpg' },
  { id: 'brownie-rudolph',   name: '브라우니 루돌프',        cat: 'season', price: null,  img: 'img/brownie-rudolph.jpg' },
  { id: 'white-snow',        name: '화이트 스노우 생크림',   cat: 'season', price: null,  img: 'img/white-snow.jpg' },
  // 홀케이크
  { id: 'scs',               name: '스초생 (스트로베리 초콜릿 생크림)', cat: 'whole', price: 39000, img: 'img/scs.jpg' },
  { id: 'scs-2tier',         name: '스초생 2단',             cat: 'whole', price: 48000, check: true },
  { id: 'icebox-whole',      name: '아이스박스 (홀)',        cat: 'whole', price: 34000, img: 'img/icebox.jpg', check: true },
  { id: 'oval-tiramisu',     name: '오벌 티라미수',          cat: 'whole', price: 36000, check: true },
  { id: 'pave-choco',        name: '파베 초콜릿 케이크',     cat: 'whole', price: 38000, check: true },
  { id: 'classic-gateau',    name: '클래식 가토 쇼콜라',     cat: 'whole', price: 40000, check: true },
  { id: 'strawberry-cream',  name: '딸기 생크림',            cat: 'whole', price: 36000, check: true },
  // 조각·떠먹는 케이크
  { id: 'scs-cup',           name: '떠먹는 스초생',          cat: 'slice', price: 7200,  check: true },
  { id: 'icebox-cup',        name: '떠먹는 아이스박스',      cat: 'slice', price: 6800,  img: 'img/icebox.jpg', check: true },
  { id: 'tiramisu-cup',      name: '떠먹는 티라미수',        cat: 'slice', price: 6800,  check: true },
  { id: 'sweetpotato-slice', name: 'P.고구마 생크림 (조각)', cat: 'slice', price: 5900,  check: true },
];
