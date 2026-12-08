// 기본 케이크 목록. 매장에서 [설정 → 케이크 목록]으로 추가·수정·숨김·사진 교체한다.
// 사진(img/*.webp, 배경 제거): 투썸플레이스 공식 홈페이지(신제품 소식·시그니처 메뉴) 이미지와
//   언론 보도사진(투썸플레이스 제공: 인사이트·한국경제·세계일보·위키트리)에서 케이크별로 따낸 것.
// check: true = 이름·가격·현재 판매 여부를 매장 발주 목록으로 확인해야 하는 항목
// cat: season(시즌 한정) / whole(홀케이크) / slice(조각·떠먹는)
window.SEED_CAKES = [
  // 2026 홀리데이 시즌 — 공식 발표 9종
  { id: 'cream-top-scs',     name: '크림탑 스초생(크초생)',  cat: 'season', price: 42000, img: 'img/cream-top-scs.webp' },
  { id: 'padding-bear',      name: '패딩 베어',              cat: 'season', price: null,  img: 'img/padding-bear.webp' },
  { id: 'strawberry-sled',   name: '스트로베리 썰매',        cat: 'season', price: null,  img: 'img/strawberry-sled.webp' },
  { id: 'winter-snowman',    name: '윈터 스노우맨',          cat: 'season', price: null,  img: 'img/winter-snowman.webp' },
  { id: 'winter-deep-choco', name: '윈터 딥 쇼콜라',         cat: 'season', price: null,  img: 'img/winter-deep-choco.webp' },
  { id: 'winter-red-berry',  name: '윈터 레드 베리 (2단)',   cat: 'season', price: null,  img: 'img/winter-red-berry.webp' },
  { id: 'strawberry-yogurt-tree', name: '스트로베리 요거트 트리', cat: 'season', price: null, img: 'img/strawberry-yogurt-tree.webp' },
  { id: 'brownie-rudolph',   name: '브라우니 루돌프',        cat: 'season', price: null,  img: 'img/brownie-rudolph.webp' },
  { id: 'white-snow',        name: '화이트 스노우 생크림',   cat: 'season', price: null,  img: 'img/white-snow.webp' },
  // 홀케이크
  { id: 'scs',               name: '스초생 (스트로베리 초콜릿 생크림)', cat: 'whole', price: 39000, img: 'img/scs.webp' },
  { id: 'scs-2tier',         name: '스초생 2단',             cat: 'whole', price: 48000, img: 'img/scs-2tier.webp', check: true },
  { id: 'white-scs',         name: '화이트 스초생',          cat: 'whole', price: null,  img: 'img/white-scs.webp', check: true },
  { id: 'oval-tiramisu',     name: '오벌 티라미수',          cat: 'whole', price: 36000, img: 'img/oval-tiramisu.webp' },
  { id: 'pave-choco',        name: '파베 초콜릿 케이크',     cat: 'whole', price: 38000, img: 'img/pave-choco.webp', check: true },
  { id: 'chestnut-cream',    name: '촉촉한 밤 생크림 케이크', cat: 'whole', price: null, img: 'img/chestnut-cream.webp', check: true },
  { id: 'sweetpotato-cream', name: '부드러운 고구마 생크림 케이크', cat: 'whole', price: null, img: 'img/sweetpotato-cream.webp', check: true },
  { id: 'icebox-whole',      name: '아이스박스 (홀)',        cat: 'whole', price: 34000, img: 'img/icebox.webp', check: true },
  { id: 'classic-gateau',    name: '클래식 가토 쇼콜라',     cat: 'whole', price: 40000, check: true },
  // 조각·떠먹는 케이크
  { id: 'icebox-cup',        name: '떠먹는 아이스박스',      cat: 'slice', price: 6800,  img: 'img/icebox.webp', check: true },
  { id: 'abak-choco-crunch', name: '떠먹는 초코 크런치 아박', cat: 'slice', price: null, img: 'img/abak-choco-crunch.webp', check: true },
  { id: 'abak-strawberry-crunch', name: '떠먹는 딸기 초코 크런치 아박', cat: 'slice', price: null, img: 'img/abak-strawberry-crunch.webp', check: true },
  { id: 'tiramisu-cup',      name: '떠먹는 마스카포네 티라미수', cat: 'slice', price: 6800, check: true },
  { id: 'oval-tiramisu-petit', name: '오벌 티라미수 쁘띠',   cat: 'slice', price: 8000,  img: 'img/oval-tiramisu.webp' },
];
