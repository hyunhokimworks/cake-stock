// 기본 케이크 목록 = 2026 투썸 HOLIDAY CAKE 매장 전단 기준(2026-12-09). 조각·떠먹는 케이크는 취급 안 함.
// 매장에서 [설정 → 케이크 목록]으로 추가·수정·숨김·사진 교체할 수 있다.
// 사진(img/*.webp, 배경 제거): 투썸 공식·언론 보도사진, 11번가 투썸 모바일 교환권 상품 사진.
//   두초생 미니·뉴욕 치즈·더 블랙 그뤼에르 치즈·롤케이크 2종은 온라인 사진이 없어 매장 전단 사진에서 따냄.
//   생블루베리 요거트 생크림은 같은 디자인의 쁘띠 사진.
// cat: season(이번 홀리데이 NEW) / whole(상시 홀케이크)
window.SEED_CAKES = [
  // 홀리데이 NEW
  { id: 'cream-top-scs',     name: '크림탑 스초생(크초생)',  cat: 'season', price: 42000, img: 'img/cream-top-scs.webp' },
  { id: 'padding-bear',      name: '패딩 베어',              cat: 'season', price: 39000, img: 'img/padding-bear.webp' },
  { id: 'winter-snowman',    name: '윈터 스노우맨',          cat: 'season', price: 38000, img: 'img/winter-snowman.webp' },
  { id: 'strawberry-sled',   name: '스트로베리 썰매',        cat: 'season', price: 39000, img: 'img/strawberry-sled.webp' },
  { id: 'winter-deep-choco', name: '윈터 딥 쇼콜라',         cat: 'season', price: 42000, img: 'img/winter-deep-choco.webp' },
  { id: 'winter-red-berry',  name: '윈터 레드 베리 (2단)',   cat: 'season', price: 43000, img: 'img/winter-red-berry.webp' },
  { id: 'white-snow',        name: '화이트 스노우 생크림',   cat: 'season', price: 36000, img: 'img/white-snow.webp' },
  { id: 'brownie-rudolph',   name: '브라우니 루돌프',        cat: 'season', price: 36000, img: 'img/brownie-rudolph.webp' },
  { id: 'strawberry-yogurt-tree', name: '스트로베리 요거트 트리', cat: 'season', price: 33000, img: 'img/strawberry-yogurt-tree.webp' },
  // 홀케이크
  { id: 'scs',               name: '스초생',                 cat: 'whole', price: 39000, img: 'img/scs.webp' },
  { id: 'white-scs',         name: '화이트 스초생',          cat: 'whole', price: 39000, img: 'img/white-scs.webp' },
  { id: 'dubai-mini',        name: '두초생 미니',            cat: 'whole', price: 29000, img: 'img/dubai-mini.webp' },
  { id: 'matcha-scs',        name: '말차 스초생',            cat: 'whole', price: 39000, img: 'img/matcha-scs.webp' },
  { id: 'scs-fraisier',      name: '스초생 프레지에',        cat: 'whole', price: 42000, img: 'img/scs-fraisier.webp' },
  { id: 'scs-2tier',         name: '스초생 2단',             cat: 'whole', price: 48000, img: 'img/scs-2tier.webp' },
  { id: 'my-twosome-choco',  name: '마이 투썸 초코',         cat: 'whole', price: 40000, img: 'img/my-twosome-choco.webp' },
  { id: 'creme-brulee',      name: '바닐라빈 크렘브륄레',    cat: 'whole', price: 38000, img: 'img/creme-brulee.webp' },
  { id: 'abak-whole',        name: '아박 홀케이크',          cat: 'whole', price: 34000, img: 'img/abak-whole.webp' },
  { id: 'happy-day-bear',    name: '투썸 해피데이 베어',     cat: 'whole', price: 38000, img: 'img/happy-day-bear.webp' },
  { id: 'fresh-strawberry-cream', name: '생딸기 생크림 케이크', cat: 'whole', price: 35000, img: 'img/fresh-strawberry-cream.webp' },
  { id: 'mango',             name: '망고생',                 cat: 'whole', price: 38000, img: 'img/mango.webp' },
  { id: 'blueberry-yogurt',  name: '생블루베리 요거트 생크림', cat: 'whole', price: 38000, img: 'img/blueberry-yogurt.webp' },
  { id: 'twg-earlgrey',      name: 'TWG 얼그레이 밀크티 쉬폰', cat: 'whole', price: 36000, img: 'img/twg-earlgrey.webp' },
  { id: 'basque-cheese',     name: '바스크 치즈 케이크(고르곤졸라)', cat: 'whole', price: 38000, img: 'img/basque-cheese.webp' },
  { id: 'newyork-cheese',    name: '뉴욕 치즈',              cat: 'whole', price: 37000, img: 'img/newyork-cheese.webp' },
  { id: 'heart-duo',         name: '마이 투썸하트 듀오',     cat: 'whole', price: 37000, img: 'img/heart-duo.webp' },
  { id: 'oval-tiramisu',     name: '투썸 오벌 티라미수',     cat: 'whole', price: 36000, img: 'img/oval-tiramisu.webp' },
  { id: 'classic-gateau',    name: '클래식 가토 쇼콜라',     cat: 'whole', price: 40000, img: 'img/gateau.webp' },
  { id: 'pave-choco',        name: '파베 초콜릿 케이크',     cat: 'whole', price: 38000, img: 'img/pave-choco.webp' },
  { id: 'black-gruyere',     name: '더 블랙 그뤼에르 치즈',  cat: 'whole', price: 36000, img: 'img/black-gruyere.webp' },
  { id: 'roll-strawberry',   name: '딸기 롤케이크',          cat: 'whole', price: 16000, img: 'img/rolls.webp' },
  { id: 'roll-choco',        name: '초콜릿 롤케이크',        cat: 'whole', price: 16000, img: 'img/rolls.webp' },
];
