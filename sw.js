// NefroQuest Service Worker — v18.81
const CACHE = 'nefroquest-v18.81';

// A confirmação é uma página sem dados de usuário. Faça a primeira abertura
// sem rede mostrar a ação pendente, mesmo se ela nunca foi visitada.
const STATIC_ASSETS = [
  '/confirmar/',
  '/js/owner-authority.js',
  '/js/normal-authority.js',
  '/js/cloud-authority.js',
  '/js/legacy-cloud-decision.js',
  '/js/auxiliary-progress.js',
  '/js/authority-cloud-decision.js',

  '/assets/vendor/supabase-js-2.106.2/supabase.js',
  '/js/progression.js',
  '/assets/scenes/ritual-initiation.webp',
  '/js/chamber-expansion.js',
  '/styles/lumen/chamber-expansion.css',
  '/styles/lumen/chamber-entrance.css',
  '/js/chamber-workspace.js',
  '/js/chamber-flashcards.js',
  '/js/chamber-clinical-review.js',
  '/js/chamber-instruments.js',
  '/styles/lumen/chamber-flashcards.css',
  '/styles/lumen/chamber-workspace.css',
  '/assets/chamber/patients/aldric.webp',
  '/assets/chamber/patients/mara.webp',
  '/assets/chamber/patients/theron.webp',
  '/assets/chamber/patients/vance.webp',
  '/assets/chamber/patients/kael.webp',
  '/assets/chamber/patients/vorgath.webp',
  '/assets/chamber/patients/selene.webp',
  '/assets/chamber/patients/edrin.webp',
  '/assets/chamber/patients/liora.webp',
  '/assets/chamber/patients/borius.webp',
  '/assets/chamber/patients/isolde.webp',
  '/assets/chamber/patients/corvin.webp',
  '/assets/chamber/patients/ophelia.webp',
  '/assets/chamber/patients/helena.webp',
  '/assets/chamber/patients/brann.webp',
  '/assets/chamber/patients/nara.webp',
  '/assets/chamber/patients/galen.webp',
  '/assets/chamber/patients/maelis.webp',
  '/assets/chamber/patients/ivar.webp',
  '/assets/chamber/patients/mireth.webp',
  '/js/chamber-art.js',
  '/assets/scenes/chamber-balance-still.webp',
  '/assets/scenes/chamber-campaign.webp',
  '/assets/scenes/chamber-atlas.webp',
  '/assets/scenes/chamber-sanctuary.webp',
  '/styles/lumen/chamber-desktop.css',
  '/assets/boss-cinema/v2/hit1.webp',
  '/assets/boss-cinema/v2/hit2.webp',
  '/assets/boss-cinema/v2/hit4.webp',
  '/assets/boss-cinema/v2/hit5.webp',
  '/assets/boss-cinema/v2/hit6.webp',
  '/assets/boss-cinema/v2/hit7.webp',
  '/js/cinema-poison-portraits.js',
  '/assets/poison-cinema/v2/nephros-nivel10-veneno-v2.webp',
  '/assets/poison-cinema/v2/aquaria-nivel10-veneno-v2.webp',
  '/assets/poison-cinema/v2/glomerulus-nivel10-veneno-v2.webp',
  '/js/cinema-movie-art.js',
  '/js/cinema-movie-sound.js',
  '/js/cinema-character-prologue.js',
  '/js/cinema-equipment-seals.js',
  '/js/cinema-victory-epilogue.js',
  '/styles/lumen/cinemamotion.css',
  '/styles/lumen/bossfinishing.css',
  '/assets/cinema-audio/v1/battle-dragon-due.mp3',
  '/assets/cinema-audio/v1/victory-sovereign-ascent.mp3',
  '/js/cinema-boss-art-states.js',
  '/js/cinema-boss-static-adapter.js',
  '/js/cinema-cinematic-intro.js',
  '/js/cinema-entry-bridge.js',
  '/js/cinema-entry-cinema.js',
  '/js/cinema-entry-seen.js',
  '/js/cinema-entry-source-config.js',
  '/js/cinema-intro-bridge.js',
  '/js/cinema-intro-source-config.js',
  '/js/cinema-victory-bridge.js',
  '/js/cinema-victory-source-config.js',
  '/styles/lumen/cinemaboss.css',
  '/styles/lumen/cinemaentry.css',
  '/styles/lumen/cinemaframe.css',
  '/styles/lumen/cinemalayout.css',
  '/styles/lumen/cinemavictory.css',
  '/offline.html',
  '/assets/sounds/bgmusic.mp3',
  '/assets/sounds/correct.mp3',
  '/assets/sounds/wrong.mp3',
  '/assets/sounds/levelup.mp3',
  '/assets/sounds/streak.mp3',
  '/assets/sounds/forge.mp3',
  '/assets/sounds/chest.mp3',
  '/assets/sounds/click.mp3',
  '/assets/sounds/boss.mp3',
  '/assets/sounds/victory.mp3',
  '/assets/audio/welcome-theme.mp3',
  '/assets/nefromancer.png',
  '/assets/scenes/forge-panorama-dark.webp',
  '/assets/chests/reliquias-sprites.png',
  '/assets/badges/badge1-384.jpg',
  '/assets/badges/badge2-384.jpg',
  '/assets/badges/badge3-384.jpg',
  '/assets/badges/badge4-384.jpg',
  '/assets/badges/badge5-384.jpg',
  '/assets/badges/badge1.png',
  '/assets/badges/badge2.png',
  '/assets/badges/badge3.png',
  '/assets/badges/badge4.png',
  '/assets/badges/badge5.png',
  '/assets/achievements/hemodialise.webp',
  '/assets/achievements/guardiao.webp',
  '/assets/achievements/cristal.webp',
  '/assets/achievements/transplante.webp',
  '/assets/achievements/microscopio.webp',
  '/assets/achievements/centenario.webp',
  '/assets/achievements/precisao.webp',
  '/assets/achievements/hardcore.webp',
  '/assets/achievements/alquimia.webp',
  '/assets/achievements/grimorio.webp',
  '/assets/achievements/louros.webp',
  '/assets/achievements/campeao.webp',
  '/manifest.json',
  '/favicon.ico',
  '/favicon.png',
  '/landing/assets/nq.ico',
  '/landing/assets/nq-16.png',
  '/landing/assets/nq-32.png',
  '/landing/assets/nq-192.png',
  '/landing/assets/nq-512.png',
  '/landing/assets/favicon-32x32.png',
  '/landing/assets/favicon-192x192.png',
  '/data/refs.js',
  '/data/articles.js',
  '/data/topics.js',
  '/data/question-revision-manifest.js',
  '/data/question-source-positions.js',
  '/data/question-revision-history.js',
  '/js/question-revisions.js',
  '/data/rapid-quiz.js',
  '/data/competencies.js',
  '/style.css',
  '/styles/lumen/tokens.css',
  '/styles/lumen/shell.css',
  '/styles/lumen/portal.css',
  '/styles/lumen/atrium.css',
  '/styles/lumen/experience-picker.css',
  '/styles/lumen/guest-journey.css',
  '/styles/lumen/game.css',
  '/styles/lumen/difficulty.css',
  '/styles/lumen/dashboard.css',
  '/styles/lumen/charselect.css',
  '/styles/lumen/modes.css',
  '/styles/lumen/exam.css',
  '/styles/lumen/forge.css',
  '/styles/lumen/header.css',
  '/styles/lumen/equipment.css',
  '/styles/lumen/boss.css',
  '/styles/lumen/ritual.css',
  '/styles/lumen/ranking.css',
  '/styles/lumen/achievements.css',
  '/styles/lumen/oracle.css',
  '/assets/images/google-g.png',
  '/assets/images/google-sans-medium.woff2',
  '/assets/badges/badge1.webp',
  '/assets/badges/badge2.webp',
  '/assets/badges/badge3.webp',
  '/assets/badges/badge4.webp',
  '/assets/badges/badge5.webp',
  '/assets/badges/badge1-384.webp',
  '/assets/badges/badge2-384.webp',
  '/assets/badges/badge3-384.webp',
  '/assets/badges/badge4-384.webp',
  '/assets/badges/badge5-384.webp',
  '/js/library-catalog.js',
  '/js/utils.js',
  '/js/pilot.js',
  '/js/character-benefits.js',
  '/js/answer-presentation.js',
  '/js/audio.js',
  '/js/leaderboard.js',
  '/js/study-mode.js',
  '/js/game.js',
  '/js/notifications.js',
  '/js/auth.js',
  '/js/portal.js',
  '/js/atrium.js',
  '/js/experience-picker.js',
  '/js/guest-journey.js',
  '/js/paywall.js',
  '/js/account.js',
  '/js/boss.js',
  '/js/exam.js',
  '/js/admin.js',
  '/js/minigame.js',
  '/js/minigame-acidbase.js',
  '/js/achievements.js',
  '/js/changelog.js',
  '/js/equipment-preview.js',
  '/js/dashboard-skills.js',
  '/styles/lumen/skills.css',
  '/assets/images/grimoire-banner-1711.webp',
  '/js/dashboard.js',
];

// Versões dos assets — GERADO por scripts/bump-release.mjs, não editar à mão.
// A fonte da verdade é o cache-buster de jogar/index.html; `--check` acusa
// divergência na CI.
//
// Existe porque o install precisa pedir a MESMA URL que a página pede. Enquanto
// o SW buscava '/js/game.js' e a página '/js/game.js?v=14.61', eram duas
// entradas distintas no cache HTTP: todo asset versionado do precache era
// baixado duas vezes no primeiro acesso. A entrada continua sendo gravada sob a
// chave canônica (sem query), que é a que canonicalAssetKey() consulta.
// bump-release:asset-versions:início
const ASSET_VERSIONS = {
  '/js/owner-authority.js': '17.90',
  '/js/normal-authority.js': '18.70',
  '/js/cloud-authority.js': '17.90',
  '/js/legacy-cloud-decision.js': '17.37',
  '/js/auxiliary-progress.js': '17.37',
  '/js/authority-cloud-decision.js': '18.61',
  '/js/progression.js': '16.84',
  '/js/chamber-expansion.js': '17.64',
  '/styles/lumen/chamber-expansion.css': '17.85',
  '/styles/lumen/chamber-entrance.css': '17.87',
  '/js/chamber-workspace.js': '17.88',
  '/js/chamber-flashcards.js': '17.64',
  '/js/chamber-clinical-review.js': '17.64',
  '/js/chamber-instruments.js': '17.64',
  '/styles/lumen/chamber-flashcards.css': '17.87',
  '/styles/lumen/chamber-workspace.css': '18.03',
  '/js/chamber-art.js': '17.64',
  '/styles/lumen/chamber-desktop.css': '17.69',
  '/js/cinema-poison-portraits.js': '16.43',
  '/js/cinema-movie-art.js': '16.42',
  '/js/cinema-movie-sound.js': '16.42',
  '/js/cinema-character-prologue.js': '17.64',
  '/js/cinema-equipment-seals.js': '16.43',
  '/js/cinema-victory-epilogue.js': '17.64',
  '/styles/lumen/cinemamotion.css': '16.42',
  '/styles/lumen/bossfinishing.css': '17.17',
  '/js/cinema-boss-art-states.js': '16.39',
  '/js/cinema-boss-static-adapter.js': '16.43',
  '/js/cinema-cinematic-intro.js': '16.46',
  '/js/cinema-entry-bridge.js': '18.72',
  '/js/cinema-entry-cinema.js': '17.64',
  '/js/cinema-entry-seen.js': '16.28',
  '/js/cinema-entry-source-config.js': '16.28',
  '/js/cinema-intro-bridge.js': '16.43',
  '/js/cinema-intro-source-config.js': '16.39',
  '/js/cinema-victory-bridge.js': '17.21',
  '/js/cinema-victory-source-config.js': '16.28',
  '/styles/lumen/cinemaboss.css': '16.43',
  '/styles/lumen/cinemaentry.css': '16.28',
  '/styles/lumen/cinemaframe.css': '16.28',
  '/styles/lumen/cinemalayout.css': '16.43',
  '/styles/lumen/cinemavictory.css': '16.28',
  '/data/refs.js': '18.80',
  '/data/articles.js': '18.51',
  '/data/topics.js': '18.80',
  '/data/question-revision-manifest.js': '18.80',
  '/data/question-source-positions.js': '18.51',
  '/data/question-revision-history.js': '18.80',
  '/js/question-revisions.js': '18.65',
  '/data/rapid-quiz.js': '18.51',
  '/data/competencies.js': '18.51',
  '/style.css': '18.59',
  '/styles/lumen/tokens.css': '15.77',
  '/styles/lumen/shell.css': '17.84',
  '/styles/lumen/portal.css': '18.05',
  '/styles/lumen/atrium.css': '18.75',
  '/styles/lumen/experience-picker.css': '18.70',
  '/styles/lumen/guest-journey.css': '18.72',
  '/styles/lumen/game.css': '18.08',
  '/styles/lumen/difficulty.css': '18.31',
  '/styles/lumen/dashboard.css': '18.77',
  '/styles/lumen/charselect.css': '17.85',
  '/styles/lumen/modes.css': '18.77',
  '/styles/lumen/exam.css': '17.84',
  '/styles/lumen/forge.css': '17.86',
  '/styles/lumen/header.css': '17.96',
  '/styles/lumen/equipment.css': '17.87',
  '/styles/lumen/boss.css': '17.84',
  '/styles/lumen/ritual.css': '17.24',
  '/styles/lumen/ranking.css': '18.54',
  '/styles/lumen/achievements.css': '17.84',
  '/styles/lumen/oracle.css': '18.34',
  '/js/library-catalog.js': '18.80',
  '/js/utils.js': '18.80',
  '/js/pilot.js': '17.37',
  '/js/character-benefits.js': '16.07',
  '/js/answer-presentation.js': '18.52',
  '/js/audio.js': '18.57',
  '/js/leaderboard.js': '18.54',
  '/js/study-mode.js': '18.80',
  '/js/game.js': '18.80',
  '/js/notifications.js': '17.96',
  '/js/auth.js': '18.73',
  '/js/portal.js': '18.73',
  '/js/atrium.js': '18.74',
  '/js/experience-picker.js': '18.73',
  '/js/guest-journey.js': '18.72',
  '/js/paywall.js': '18.70',
  '/js/account.js': '18.72',
  '/js/boss.js': '18.72',
  '/js/exam.js': '17.34',
  '/js/admin.js': '18.31',
  '/js/minigame.js': '18.73',
  '/js/minigame-acidbase.js': '18.54',
  '/js/achievements.js': '18.64',
  '/js/changelog.js': '18.65',
  '/js/equipment-preview.js': '17.87',
  '/js/dashboard-skills.js': '18.61',
  '/styles/lumen/skills.css': '18.72',
  '/js/dashboard.js': '18.77',
};
const ASSET_SHA256 = {
  '/js/owner-authority.js': 'd9a95faf4e7b068c5f1a7452fada63e12ac3f087d7ae8f7cb5f73a633d09c819',
  '/js/normal-authority.js': 'f3f40a71767edc20fd425cbe237a57bc95a64f112c1d0edc6ec9fc5ee3fbcde3',
  '/js/cloud-authority.js': '9cb9d49aff73a965f8fcbfb4b7068dd40e33ff296f3610a113cbc5eb4c3a36c9',
  '/js/legacy-cloud-decision.js': 'cbda163b81f300e8de898aa35d7935dbcb4fe22f61988aebbd544aaec3533085',
  '/js/auxiliary-progress.js': '7bc5f163577fe11a562acb4b08715ef59d53dc88d3607018bc1c468a3bd89ce5',
  '/js/authority-cloud-decision.js': '94161a22feaf0aecb68f83266fe84fec5229a6c041c5554e04b6d30cdc663d75',
  '/js/progression.js': '3ef4d48c6280eae7da19ac970508ba3d87b26ed36c205ba3a55854187e9a6edd',
  '/js/chamber-expansion.js': 'df91cd998b831d2257a29e12efbb8e6071c5917593e94ef183cd3c32685b4b17',
  '/styles/lumen/chamber-expansion.css': '7add9404b8c5d2e008470f590c6d04a599fd60d076d5052a01a258e0c01fd339',
  '/styles/lumen/chamber-entrance.css': '2841772b4082946aa5160bceefde7dc93598d03a832b4ffa7128ab91c7132c4d',
  '/js/chamber-workspace.js': '2148c6f5d6dff50ea46f2977ec492e8629677820fb2e5c620846aeec896b91a1',
  '/js/chamber-flashcards.js': '747578bb8f7b08f39bf7805531daf574e50526248f89d36e0a3f54f7d88482ea',
  '/js/chamber-clinical-review.js': '1002b5c0b555c40b2399931ea3fd10a2e4ca89d3ccae67015743f0b38075eeb6',
  '/js/chamber-instruments.js': 'c673701084300e4499c75a6e9d2b29ae1db0da384cce4f535fdfbb410e9719eb',
  '/styles/lumen/chamber-flashcards.css': '2737a2b47355fe2ca972caa215e1588a3c03abe7e5abfc5d49d5f539a26cc83f',
  '/styles/lumen/chamber-workspace.css': '285c1c36ff800cbf3d4629edfe0bfb28aed0dbd6a5569748cf8e58093a0b8baf',
  '/js/chamber-art.js': 'f06011b53536d9d9a4c9c5ab3219c49f045472e2ef5432f2542a039c9d5dce94',
  '/styles/lumen/chamber-desktop.css': '1f9a9f8f933a31c9a14ed4cb95deb5a3d8c38f9a0cb65513620ded226dfef877',
  '/js/cinema-poison-portraits.js': 'c21674788bd8edeb60a3f8426863b23d18656bbd76eaed911a585bbde76dc0d7',
  '/js/cinema-movie-art.js': 'fcfa6ffe495512f8a8ff448e68591826a86771e5458d4ad4d8fe32bff6d23931',
  '/js/cinema-movie-sound.js': '294e3fef93c18fc4191503b2bdfda9801f12ec3698c82889f97286c91690fc67',
  '/js/cinema-character-prologue.js': '3be2878be70e33ae6b94e0e12f8e433274dc2b181ec8384e41eb0181aae699b7',
  '/js/cinema-equipment-seals.js': '35d76cca656b6b5eeb6f869d18562f5d143d35c96f4faee666eb125db9bfb44d',
  '/js/cinema-victory-epilogue.js': '34ae3f25a2e703065d65240a928c611ce961fb8452bb42c54abe3d55c1494141',
  '/styles/lumen/cinemamotion.css': '65630548a6c0cb4db4381597071aee0a7cbd547f87ea4a47bb4db9d57d231c43',
  '/styles/lumen/bossfinishing.css': '3120c32e815550cbfbecc9cfc9be4ea5d95368d2f199d2ce97e627bc9a294733',
  '/js/cinema-boss-art-states.js': '337219ff843ee9d4f8ac2abd7958b340d88459997564fef5805dc1462ff1fd93',
  '/js/cinema-boss-static-adapter.js': 'bdc9285e109b52413b1e4f89e7764cf1de6d799c2614e72d04237d2f1f5fca83',
  '/js/cinema-cinematic-intro.js': 'aa7f549fcfa0a93db1edaabf150197535882233690add1c3189f4061788d3429',
  '/js/cinema-entry-bridge.js': 'a24e213d3b31d49a6ffbf81bdb1fd7c19f1f9ab08a21718a86cbb614d816167b',
  '/js/cinema-entry-cinema.js': '9d259afc2124751368182e50902317c0b3301aa79efba751ff7ad4594d56efe8',
  '/js/cinema-entry-seen.js': 'e0e2780d179a275ad9b91c48b0975e4a157d38e0f42c3aecf7a53b3ab2f9a17d',
  '/js/cinema-entry-source-config.js': '015851be0889c7a07f53b5d0d1cb0395f64c7c58adf5ccfc2c700fe05382dd99',
  '/js/cinema-intro-bridge.js': '1ef9199d31678b3fed9190fb16c3c96655822afee7ad73ccc7e68ad749c21f8c',
  '/js/cinema-intro-source-config.js': '3513830fd3eda3801491c073bc2d534d0f87b67a23878d8a40e06092fb6e5e06',
  '/js/cinema-victory-bridge.js': '7dd0c460dc74bb22bce6f18b65d05ab4624975a55ef19ba61af0184cac07d1d2',
  '/js/cinema-victory-source-config.js': 'c75a3c1fe2b3c90f4b98d2cbd7a878fd1f297461a1dac571fca38557d7bd90f1',
  '/styles/lumen/cinemaboss.css': '940c07db602b2c4cbb6f841df7ab2549f2b89362d079fb49c2585857910c4c77',
  '/styles/lumen/cinemaentry.css': 'b21cbbc5303777837f7db74c5fa479d3c1ec908d2f4967e0d3f359b343923089',
  '/styles/lumen/cinemaframe.css': 'b1811e13473139a77ed11605ed50f7079843b750210cd6d5d852efe34948ad9d',
  '/styles/lumen/cinemalayout.css': '8cb0f9d8c77cde964ed07f5d84578c4892529d3b9953dd88b94b0bf02849ef04',
  '/styles/lumen/cinemavictory.css': '7facf90d52a9e1a8c1c24846902ac03d1c79a93efcc5703b97770a3493a45d77',
  '/data/refs.js': 'e5e9c374856ee6ea4858620452aef786fe21f276c3cb6677956a350c9f9da875',
  '/data/articles.js': 'fac6bea162f62de6b7ae7e35650e5e5d60fc5f2e022e9de5c0fc038015e761cf',
  '/data/question-source-positions.js': '0497808008e7118e1913ba0805fa5b32b0e7cb4e15ceb969bced4f39fff8ac2d',
  '/data/rapid-quiz.js': '93bf905c3a15e7ff8c35ec3d8199cefeea0b369c9b0a974e5941ef4b7f043034',
  '/data/competencies.js': '4f43e0a7a3487a4c2f398869d53ec75467d1076936d00f3b1b10b031ca5b7671',
  '/style.css': 'cfeb2c194b39c23b362ce82757e548e9fca034e8982fcdf056b6da5f045133f0',
  '/styles/lumen/tokens.css': '4c213bfbdb39bb309bf052e7ca8ca199be1ac4841253b2566f1e9795387c5d83',
  '/styles/lumen/shell.css': '4aec071a167ec716849b968c686d23a487445b312f399ded1ba0e74882743e97',
  '/styles/lumen/portal.css': '5e36261d6e570202f0367e98693a146d40ebf073c412a373f3766320106d793f',
  '/styles/lumen/atrium.css': 'accd66bab320581563194e557efdf76bc23277c2eecfaecafa61536b4b93cde2',
  '/styles/lumen/experience-picker.css': '88643249aaa5ffcd5986afe7d0893ff3ed871d82219ae4af25a9a8e7de74e90f',
  '/styles/lumen/guest-journey.css': 'd0dc0f1fc005bdb343ae6de47d723f8e9abedbbd872ae0ee88533f90b3ba7d39',
  '/styles/lumen/game.css': 'bcc023b81df33d380db0998d18e7816c0eab527abf8f508e4741794ec6761dff',
  '/styles/lumen/difficulty.css': '6103ff6e11e09dd61b7698bad19c7ec7583584917234552fdf1546835e73a728',
  '/styles/lumen/dashboard.css': '4acc2d9b89d9b58d1d25be952bf41ebf10ae3231a66c70774ec9feb6aeb3e770',
  '/styles/lumen/charselect.css': '4b0015e54a454cccbe6352f6d20b030a65d724171a6db150ad6c39f16e0a44f0',
  '/styles/lumen/modes.css': '31c90c127a81a1d0b903069a79dca9619826c2eec99f8b710fa7289de66ae18b',
  '/styles/lumen/exam.css': '68012561aef0aed4a1ef286c674227e69e2b1f52a4cb87e02c70452da92f2d34',
  '/styles/lumen/forge.css': '3629421c6195f5e513f93e53d22a4a602afe6f3a4102b06b667a85792d2dece7',
  '/styles/lumen/header.css': '49cb1a8f4255c1c5b08982e2f070142e0a70991dbad47d4f626b04acc0b39e94',
  '/styles/lumen/equipment.css': 'ad848abb1da0bcc2cc793c3fd2bd5a93d3059f0c12266bc8fe517c86d02c7822',
  '/styles/lumen/boss.css': 'c5d25c9b615556dfae4356d869a1c7fd2272a2c243640a30dbf759279187f1a5',
  '/styles/lumen/ritual.css': 'b8b89c899f7ed8d2057694daca1b4692f26161934a064994178ddea55206f932',
  '/styles/lumen/ranking.css': '383d8fd8db2f98258a3dbde91c0019aa73b50a5be190e23b1ead980e53ee280c',
  '/styles/lumen/achievements.css': '667c83fa9ed33b4863844ad83be75e9589cd6fa4a992d91fefb21d12048349f8',
  '/styles/lumen/oracle.css': '2d65c7b99dfc7ec9ff004506a58feae2576ea85cabed45b30c405994df50b8aa',
  '/js/library-catalog.js': '5198067a216717554f4d0a115cd5b6ebc7ee2ac171daf35f51e08302f82eff77',
  '/js/utils.js': '2d51823f62ae47b29d569267d6bff46daa90f9d6be68f4bd7306938d8bf1e43b',
  '/js/pilot.js': '03ca2a1ecdd9d9121048782d2f837dbf19ee5dbbb189cb44f5a540c5c1cef385',
  '/js/character-benefits.js': '96448f50cf6c392ca5fe95ffc6335af20f2bbf140ebd5b247a790c74d7db29cf',
  '/js/audio.js': 'c9f80d286cc5186fcc327c6d73578c40c9257ed38960fbbe6d87f1c8648d17c6',
  '/js/leaderboard.js': 'c5cf3a86390ad24d297c28107af75e38c6edd305987befa425288f4b158b2eac',
  '/js/study-mode.js': '7c55462bf89e37b0f1577e31ce0417b67934bd64e3cadf34ebca6869eeff03dc',
  '/js/game.js': '18bbb79e9645e95c50153f6cc5c71260d7142e6965f70e0a7daa6fdd35a81567',
  '/js/notifications.js': 'cc6aa25b1078e6c0d16dbfb577b3c0722ee88dfac3d15efe9110a55861432b26',
  '/js/auth.js': '6159879349a9440a67117bc102ec53f47d839e0919477d142d73c01384bf7241',
  '/js/portal.js': 'b2874a034e549ebb2f1bfbc3e259f1da63803a5fedeb2398525d2c6458dfecf7',
  '/js/atrium.js': '2b46d5bc838937183f73dcf26ab883d812d1a4003464e945c998d40d2b4f0e34',
  '/js/experience-picker.js': '737149911fe540996541fed4d2ac39fa22f7ed5edec70038b45a2faffe948713',
  '/js/guest-journey.js': '7c84ece8591ca035f4a12f0f486409cb123bb80283dd530e5ac820b919928272',
  '/js/paywall.js': 'cd92f4b7b53ca1db4b5c701309f3743c5dc56592d39586326b11a75f6069c902',
  '/js/account.js': '0d3387471aa58cc52a1170a30218af89d36eeb7e4d263852ea53cff66a55b831',
  '/js/boss.js': '58bed61d94814b9127045c490d4a980b29783ba6282fa77295b0c29671df8c1f',
  '/js/exam.js': '5772d86445d89cbe32c80e965940df1985951907d24a691c9f435b023d2f2ccf',
  '/js/admin.js': '600c2cb8ed28355fa7974c7a00ea669f356b4f3ec356e9ed3ff685ea7bc3a5d4',
  '/js/minigame.js': '664b9cf2175b8fea7872a95f39792933e1d98fbda1652f48c9a1e4df757beeac',
  '/js/minigame-acidbase.js': 'df820b555a0314c4a836b7a11ba891f344022e6b164593a338959e1080cb1686',
  '/js/achievements.js': '48c37ec849a3d4838965888d98aeb9e32f71fc5efb7c1b853d58f9dc60214b6e',
  '/js/changelog.js': '97ce70dec2f5cf24b6cf803acb8bfc9ef1f0f1bd69304885204d98e1a84db7bd',
  '/js/equipment-preview.js': '1a4ac081a575301599792e8ff33df70bb3f88211db7924c8dc8c0b1abe4d6dcd',
  '/js/dashboard-skills.js': '45cde281ad2b76fab0fd692c54b4db349dd02cf738e0a12292a8be05164ce32d',
  '/styles/lumen/skills.css': '1d78053450cfc4adbf2b43f5d3001537507b03b6f403333ef36bec276976bbe2',
  '/js/dashboard.js': '2c566774ce54cc0563c7460d1a351c0622eec920b6600ca2ab3fa319414ff3f2',
};
const MEDIA_SHA256 = {
  '/assets/scenes/ritual-initiation.webp': '4ea7ae390b1744917672169d0a22aced95c365304b36d699b147666169d4ef78',
  '/assets/chamber/patients/aldric.webp': 'a9ed18b164e9b5ce5ac9c2fc42b17a80e80186c7cc105600ee2156aa72053836',
  '/assets/chamber/patients/mara.webp': 'f2f2d8a2be7d7c3ea0c77b7403037672ef843575581402936a6ea9f79f751575',
  '/assets/chamber/patients/theron.webp': '4b8eafb84f0eba898c99815bba0b65d4cd3bea577d76e94b64094ad70d677f99',
  '/assets/chamber/patients/vance.webp': '232a549dcbfca9f1ced28e3e5b623ec9981b8332692a7cb5e98b7016e85260d1',
  '/assets/chamber/patients/kael.webp': 'e4834320f1daad1317fd9e6bec53ea2a8baafafcf2c5d4cbd9b2958497b19ba4',
  '/assets/chamber/patients/vorgath.webp': '1b280846555743e88a35008e8d4f9dc72e6f953829ee5aaed211a9560bc290cd',
  '/assets/chamber/patients/selene.webp': '256941d3d41ca16ffdb9fef3ea759951bba8db9b4f76f937cc867bfe6afc03b7',
  '/assets/chamber/patients/edrin.webp': '636431810938b2adbcfa40bf187a8f22a60a347eade6aff158e42994248c827f',
  '/assets/chamber/patients/liora.webp': '47b6ec89d8f51517a270a2356c342184d4cf72491cef55666645e043c88c7416',
  '/assets/chamber/patients/borius.webp': 'a3d696df5a381595dd1aa7b8298f6ffc91b2c95084a5e9b7d0dea345e5b774db',
  '/assets/chamber/patients/isolde.webp': '796e7670366d4e070b5707291987691703ec127ffe5736e27681263e9acddac6',
  '/assets/chamber/patients/corvin.webp': '98e2738f72eef9ebfee73424f8a5f01d672581b6f936190bf7a22ef095baab11',
  '/assets/chamber/patients/ophelia.webp': 'adeffdb0a3f5525e186a325c26f405b0845735ec407484548e375fc96721a07f',
  '/assets/chamber/patients/helena.webp': 'db93a6564a888014903e4b0d30876019c11c707e5df13ddcb7083f21ebf43e06',
  '/assets/chamber/patients/brann.webp': '7b0616e6a54a09410a95dc3741740575c1e4a71d48c1d24acafe6c478079eb32',
  '/assets/chamber/patients/nara.webp': 'f2cffc3bcae7e433d7fcf1133bcde45a5c55be56f113d5d864e24e81a935285d',
  '/assets/chamber/patients/galen.webp': 'f758b9e6560eeefa9d9b26b83847b8123e44ef08803d80372f0150be32f350e9',
  '/assets/chamber/patients/maelis.webp': 'ee3aa3994a79f4aa4497bfe50c8298d68c6389f16c9983c51364a61eec46ff78',
  '/assets/chamber/patients/ivar.webp': '189b61120d25895b72b82a84ecb9704e05e7ec3c9118685a395b309ba40bc971',
  '/assets/chamber/patients/mireth.webp': '8cf71a2eb20d2a231984883c8e586e2b2e0bc899687a70f87bb1dfe426a08705',
  '/assets/scenes/chamber-balance-still.webp': 'd6de449d2ea09c1b83a3b2ecb2c0ad3ea7732e431aec770f3cddd54ace220891',
  '/assets/scenes/chamber-campaign.webp': '02aa7fa0c93a7bb1a3e126cbde2426f83dd3b7ea7d23ff3893a0e98def7d4bad',
  '/assets/scenes/chamber-atlas.webp': 'af77176f30ea344492aaf72d0b790f69284235ca37d9c1650aa2b385c02533c9',
  '/assets/scenes/chamber-sanctuary.webp': '77cd33f1747639786fb5d20d86a097b6436416b62faa54d89739d25776c6f64b',
  '/assets/boss-cinema/v2/hit1.webp': 'ebb30de33d24330b201d52c08ccf1424725fe42d5c961151907abdba0f9e32fc',
  '/assets/boss-cinema/v2/hit2.webp': '565adea6e71386c0306d151c236e8018622616a3cf777952183a1633d86ee7b9',
  '/assets/boss-cinema/v2/hit4.webp': '16f45dffb5c764d08888635a32e6b557368903b6f98ab31e78bb1df0331d971a',
  '/assets/boss-cinema/v2/hit5.webp': '009fb8ac53383c7d69fad43a539a896a80d8194d1d53a2423d3a8b87abc47116',
  '/assets/boss-cinema/v2/hit6.webp': 'd9580dcfa51c7128a0cfb97d22fd37be847e69f47cecb46736ed8d7bcc15742a',
  '/assets/boss-cinema/v2/hit7.webp': '2b8a2d0441f6f9334720486b9e960d085d8b1adb2a0048a7cd290a5d42f17423',
  '/assets/poison-cinema/v2/nephros-nivel10-veneno-v2.webp': '6ac08a66f1e160025e8925147d6e97b3d89e351cc9b5234c32acd4cb81ada8bf',
  '/assets/poison-cinema/v2/aquaria-nivel10-veneno-v2.webp': 'ad0179fe8f6a32182e9c0dfaff5873f836d7d4d079a21e9ab18a135bf2d858e7',
  '/assets/poison-cinema/v2/glomerulus-nivel10-veneno-v2.webp': '2a3445245f91b69ee34366265b50a8ba7854ed06776e59194be4abc559f5a1d4',
  '/assets/cinema-audio/v1/battle-dragon-due.mp3': '1c5a91ab37c70c7251640f93a54c4f145b3da0f4cb90e0e0e36181387abfcbc0',
  '/assets/cinema-audio/v1/victory-sovereign-ascent.mp3': 'a24323e1a4c3cc3c4c78f6d3612f291cf3442ad0652fa622cf893657786b6327',
  '/assets/sounds/bgmusic.mp3': 'c397afd08dbb8bfc4415a0d1803b805bf05209c0ee0ae9599affe3fa38bcc80a',
  '/assets/sounds/correct.mp3': '075313a9488797873d3c755f84b353a179e4cb103708b0508a970a2c4e373eaa',
  '/assets/sounds/wrong.mp3': '5f71e2bdd82963a9d963b620819c7a7e88f13c4f8d042d6d2208717d7a54ea07',
  '/assets/sounds/levelup.mp3': '03017b72d2b995363f2d28b2a223839849dd0ab471a154d8efdc27925fa0993e',
  '/assets/sounds/streak.mp3': 'b8f21f39a73dfb1ca5e884f8d5d52305ad26c625a66292e13b71741a37f60eeb',
  '/assets/sounds/forge.mp3': '02477f081561799de62d541f6d2273dd031424bbfc4b3c11a35c0412547bc02b',
  '/assets/sounds/chest.mp3': '5894171ad1ad2cd3a06f981d9537107b0acec0599d0da160000d949bc575727c',
  '/assets/sounds/click.mp3': 'f8f8e950fd93f68c551d127ad40273f33bcde335e1fa0c89a4697ebf1802d229',
  '/assets/sounds/boss.mp3': '59976b9bc188960e84d07d5db8231cfafd7363628315b1d7e8ae986a261d426a',
  '/assets/sounds/victory.mp3': 'f810abb5d0eadce6b0b6483095531d187e1a057c59cd611486b744870f055cc3',
  '/assets/audio/welcome-theme.mp3': '1d1275094963570ed2985566e2805ccb64ece79da1fbc00df0f39f44971b1488',
  '/assets/nefromancer.png': '0a72cd91e47b5908c858e53bb439891ea23272613bd145e0766f81730622142b',
  '/assets/scenes/forge-panorama-dark.webp': '3f88102e10b909af7d83a9440a08460facd8c56ad7695de2be16650526139a03',
  '/assets/chests/reliquias-sprites.png': '8eee1c4901f6d465a5ef1077267a46e9727edbf5a73e9375d0a88fe1c8527594',
  '/assets/badges/badge1-384.jpg': 'b477c017c83a435743377080738acb9ef074253e8feba532a458d4ef09a27993',
  '/assets/badges/badge2-384.jpg': 'e19ef2398a9e49e8c6fea26c3528d7bfc4619c74e25a899ca9f6b1acdb043045',
  '/assets/badges/badge3-384.jpg': 'a022b4329d830e1256c52fe004784422299a1898893b2a3536ce55a5982bf03c',
  '/assets/badges/badge4-384.jpg': '3d4a6e7b7ffb4f6e7ad877f9f3fcec2a2bfa72f560a3f4312bf9778689482965',
  '/assets/badges/badge5-384.jpg': '51aee6bb6b8953b0fba8bf8a04f320dfc0b6434bfb29ff1651d4f3215ec319db',
  '/assets/badges/badge1.png': '447cb308d67d2e7e9894a0b2ce04e13798fcec4b1c79bf7369a467794fdc0486',
  '/assets/badges/badge2.png': 'c053ccc052bce88c3f497db9d39df10ebd00e5a254200c5c451cf4330934f8b0',
  '/assets/badges/badge3.png': '04bfd227ccc848417abac75b7584ca4ec0a6d29cbb164f8d749af2941f873189',
  '/assets/badges/badge4.png': '8a1d842184ef3a4452a5cdf70baf25e508c245cd5d5712523167228f8e89e059',
  '/assets/badges/badge5.png': 'ba5f98a2722dface24a32120d5501830b3dd54e1c470492c580f80c39b274012',
  '/assets/achievements/hemodialise.webp': 'f7ed514346ff506850f444f60fa8ae9cb2c1039524b8335d1192aa3e1ac84680',
  '/assets/achievements/guardiao.webp': '6284c6d50c864b30ad07ed1bb66bdaecbc983b13859c42c5b3d858c1c7faf73b',
  '/assets/achievements/cristal.webp': '5289a4477e60430cf3715bf4bfd8ed9b7afa9d00a999b7f644cf19b00b29a6ce',
  '/assets/achievements/transplante.webp': 'abc1ffdddf2158de2edb0dd5bd48b0fb6b312af24cabb0fe5369095f67aa4dbb',
  '/assets/achievements/microscopio.webp': 'b59ccc8f741c88c97f555319aeae460592dbff8867640f4600d1ddc3cfe97eb2',
  '/assets/achievements/centenario.webp': '86f6f5b726e0c6d9467b2c96f4396deb10a63a0960cebba41e5d8584cdaa4011',
  '/assets/achievements/precisao.webp': 'a45ba78153cf3ef317bfdbf6239192780b447b4bb9c812a2c0562127c3d8f2ab',
  '/assets/achievements/hardcore.webp': 'c65d79da01f82deecb751472ce59b7f537c6383652437a1cb9f8477835fd9205',
  '/assets/achievements/alquimia.webp': 'c5be0aa965474f17f7c8dd4a40f07a75e9ed1bc064fea1060c63d396dabf62c5',
  '/assets/achievements/grimorio.webp': '452e37ca7834c358037cbc71f0d7acd831235a361cd7fa368966c7579e3d3ce0',
  '/assets/achievements/louros.webp': '7769da16f6615d3f84234ab73d4dfb10420160dbf1d27c2f26cb79f79d9ddc98',
  '/assets/achievements/campeao.webp': '336fc9ff383d7b5ac912468870ae10e4eca44ffa952675d0a98406e91b7a5e35',
  '/assets/images/google-g.png': 'd1ce9c2af0b10a7333abc99bc706f9a6a199e5b65bf3e3009624f076b8638e6a',
  '/assets/images/google-sans-medium.woff2': '7ee2b232de66f7530be28964818bc8a813e62553138e48bffd917e95b19bd7fa',
  '/assets/badges/badge1.webp': '5455e9d2202ffe4df80cdde25d9485af459af112388ce1b969b42e6773280c7e',
  '/assets/badges/badge2.webp': '351a1a84cfa06c822c17726d48fb3b76055b79f36c4aef247a55581b7200980b',
  '/assets/badges/badge3.webp': 'aece4d8c808120b2c43bf60db476db6e032764d51dddcdc2496548d65b3041bb',
  '/assets/badges/badge4.webp': '77a8c4d2e5e95f0cc976dcfce3c4d524da0d31217546f45c720f098987ec0d5e',
  '/assets/badges/badge5.webp': '0ef406106f9a96a2f67c2074ca1c90c0b903e5ed43f5ab2ed7e29af5cc108208',
  '/assets/badges/badge1-384.webp': '6160e99bdceda8131d9959c943c49cef30dc878257616497e187cf35ed297777',
  '/assets/badges/badge2-384.webp': '1f2a68efacfaee7b36c66a76fb615ad4bfd14826d5a86e047c215102ecd9f598',
  '/assets/badges/badge3-384.webp': 'b86694ca46ade3d875f49760e3cc1f40880ea374ab5f86520516814c3175978c',
  '/assets/badges/badge4-384.webp': '413e00498b806e76fa6d9c7f0946b2576d0ee7f3c816b3fb79edc659df4c326c',
  '/assets/badges/badge5-384.webp': '1bc4846b4ed69f85f45acb15edfce3ab02951f2f9ebcdbc7e549d7927bd73378',
  '/assets/images/grimoire-banner-1711.webp': 'f7f97379245f5eacb2f2104b94c4f60e6ab62c81d099738666b4f814678b54e2',
};
const GAME_HTML_SHA256 = '0dd405f978b55680825f6f3db55d37af868c7a89a2f2218e196c9f1396735d29';
// bump-release:asset-versions:fim

// bump-release:offline-integrity:início
const OFFLINE_FILES = [
  ["/offline.html","7d859b60b787873c2d1689a47416f3d0a9796a451c681723e8b45014ab5f0016"],
  ["/js/answer-presentation.js?v=18.52","ae76b037b02d7977172a866f9e1dc7d8a21c66221a69cbbdb0cf2676f3ad8881"],
  ["/data/question-revision-manifest.js?release=18.80","b49e729507b498c6a44276a50b9b2a27452fdc54716f7fb08356ff58c8494138"],
  ["/data/question-revision-history.js?release=18.80","8cf16553e4a824ee6e5540517dbab9ecf8d9c1a8230e43f84f72e16ec8cde6a4"],
  ["/js/question-revisions.js?v=18.65","430afe5a9ebd2ec7e84ccbb9ff8189c9bd9f88eb52c91f90b61a2bbd29af3a17"],
  ["/data/topics.js?release=18.80","e563457eb2666a5fd31fc50e784ffacc1b00cb7143074cdeaac8d62543767dc3"],
];
// bump-release:offline-integrity:fim

// Única ponte para versões que ainda não gravavam um pacote verificado. A
// cópia canônica antiga pode já estar misturada: não confie no nome do cache.
const OFFLINE_LEGACY_BUNDLES = [
  ['nefroquest-v17.47', [
    ["/offline.html", "5dd7fa5d6f0ad7dc5d4509bcbd4eda59fb9b03fe8789e545c98f1c927f68b61c"],
    ["/js/answer-presentation.js?v=16.09", "3f6b509ad3f1a8a71f259837a358eb0e6f6ac34f0478bee36a6fa4f44a506a1e"],
    ["/data/question-revision-manifest.js?release=17.47", "24ab2b1a9ebeb5ad8d49c943e2fbc731ca7fba8ab93d399c01d6ca74fb9f8815"],
    ["/data/question-revision-history.js?release=17.41", "0c183289aa4131b4c816142ab006d8a039b9d11ba012eca6d48d06e641328c06"],
    ["/js/question-revisions.js?v=17.27", "855d5deb204150997ca2efbb46e2629535c4ed3c80d7371e85623cb7712ae6b4"],
    ["/data/topics.js?release=17.41", "694a47016a118167ae3a9f5d5afae816ddf3d8321530e354f75f988d782de2dd"],
  ]],
  ['nefroquest-v17.46', [
    ["/offline.html", "dd46a244c0b97b075ea8e08c8e1cef100c91c2b5bf2354dff4d4e06cf6157fcd"],
    ["/js/answer-presentation.js?v=16.09", "3f6b509ad3f1a8a71f259837a358eb0e6f6ac34f0478bee36a6fa4f44a506a1e"],
    ["/data/question-revision-manifest.js?release=17.46", "5b4ed02c40ae2771c97325cfb7a967b3c6d0e8ab13565df3506926cb5d129491"],
    ["/data/question-revision-history.js?release=17.41", "0c183289aa4131b4c816142ab006d8a039b9d11ba012eca6d48d06e641328c06"],
    ["/js/question-revisions.js?v=17.27", "855d5deb204150997ca2efbb46e2629535c4ed3c80d7371e85623cb7712ae6b4"],
    ["/data/topics.js?release=17.41", "694a47016a118167ae3a9f5d5afae816ddf3d8321530e354f75f988d782de2dd"],
  ]],
  ['nefroquest-v17.45', [
    ["/offline.html", "533df741217d6d5d0c721b9f039bb8c4ff76fa11ecdd10d0d114df7c07b741de"],
    ["/js/answer-presentation.js?v=16.09", "3f6b509ad3f1a8a71f259837a358eb0e6f6ac34f0478bee36a6fa4f44a506a1e"],
    ["/data/question-revision-manifest.js?release=17.45", "834b841dcdd3c151b1d3223ebe77b0b556fe847a851b2fbe1823b99156173f6b"],
    ["/data/question-revision-history.js?release=17.41", "0c183289aa4131b4c816142ab006d8a039b9d11ba012eca6d48d06e641328c06"],
    ["/js/question-revisions.js?v=17.27", "855d5deb204150997ca2efbb46e2629535c4ed3c80d7371e85623cb7712ae6b4"],
    ["/data/topics.js?release=17.41", "694a47016a118167ae3a9f5d5afae816ddf3d8321530e354f75f988d782de2dd"],
  ]],
  ['nefroquest-v17.44', [
    ["/offline.html", "16fc2b97125f5ad87c6c5b1002c3989251ca2fb41925c5124e9df86000208eb2"],
    ["/js/answer-presentation.js?v=16.09", "3f6b509ad3f1a8a71f259837a358eb0e6f6ac34f0478bee36a6fa4f44a506a1e"],
    ["/data/question-revision-manifest.js?release=17.44", "1a60306e2e10452c593f3464a9ce3fcb3ca2c8331422905b1f8ee60beb1a4d01"],
    ["/data/question-revision-history.js?release=17.41", "0c183289aa4131b4c816142ab006d8a039b9d11ba012eca6d48d06e641328c06"],
    ["/js/question-revisions.js?v=17.27", "855d5deb204150997ca2efbb46e2629535c4ed3c80d7371e85623cb7712ae6b4"],
    ["/data/topics.js?release=17.41", "694a47016a118167ae3a9f5d5afae816ddf3d8321530e354f75f988d782de2dd"],
  ]],
  ['nefroquest-v17.43', [
    ["/offline.html", "08ec3a2449437036571a370df2fbbc0fa40861fc2f0008f05dc52a94fe3dfc7f"],
    ["/js/answer-presentation.js?v=16.09", "3f6b509ad3f1a8a71f259837a358eb0e6f6ac34f0478bee36a6fa4f44a506a1e"],
    ["/data/question-revision-manifest.js?release=17.43", "f3dbaccc98fee56b94b9bea04ca578b7bbe79f10cea0297aabe5bbbdd28e4418"],
    ["/data/question-revision-history.js?release=17.41", "0c183289aa4131b4c816142ab006d8a039b9d11ba012eca6d48d06e641328c06"],
    ["/js/question-revisions.js?v=17.27", "855d5deb204150997ca2efbb46e2629535c4ed3c80d7371e85623cb7712ae6b4"],
    ["/data/topics.js?release=17.41", "694a47016a118167ae3a9f5d5afae816ddf3d8321530e354f75f988d782de2dd"],
  ]],
  ['nefroquest-v17.42', [
    ["/offline.html","464a89c32bc9a9b8506018ed443768687e34bc4daa7c2c4fd465d72a9a293bf9"],
    ["/js/answer-presentation.js?v=16.09","3f6b509ad3f1a8a71f259837a358eb0e6f6ac34f0478bee36a6fa4f44a506a1e"],
    ["/data/question-revision-manifest.js?release=17.42","2be658c609a759edb1d53525bc363b149d9a0b41d17f57bb6d34bacad6adaa6c"],
    ["/data/question-revision-history.js?release=17.41","0c183289aa4131b4c816142ab006d8a039b9d11ba012eca6d48d06e641328c06"],
    ["/js/question-revisions.js?v=17.27","855d5deb204150997ca2efbb46e2629535c4ed3c80d7371e85623cb7712ae6b4"],
    ["/data/topics.js?release=17.41","694a47016a118167ae3a9f5d5afae816ddf3d8321530e354f75f988d782de2dd"],
  ]],
  ['nefroquest-v17.41', [
    ["/offline.html","a20041d8d24078d17a722814530fe385277ff887f42a3a57e2e7eeb624987ff2"],
    ["/js/answer-presentation.js?v=16.09","3f6b509ad3f1a8a71f259837a358eb0e6f6ac34f0478bee36a6fa4f44a506a1e"],
    ["/data/question-revision-manifest.js?release=17.41","e83f9403b89e970ed1a122fbbecab820e3de829786ccc204f991d3fd0261b38f"],
    ["/data/question-revision-history.js?release=17.41","0c183289aa4131b4c816142ab006d8a039b9d11ba012eca6d48d06e641328c06"],
    ["/js/question-revisions.js?v=17.27","855d5deb204150997ca2efbb46e2629535c4ed3c80d7371e85623cb7712ae6b4"],
    ["/data/topics.js?release=17.41","694a47016a118167ae3a9f5d5afae816ddf3d8321530e354f75f988d782de2dd"],
  ]],
  ['nefroquest-v17.40', [
    ["/offline.html","a0ea03660cccff623131e69cd3199ce84cacf9fe76e2d954493c7dbcf097b06b"],
    ["/js/answer-presentation.js?v=16.09","3f6b509ad3f1a8a71f259837a358eb0e6f6ac34f0478bee36a6fa4f44a506a1e"],
    ["/data/question-revision-manifest.js?release=17.40","49920cc52744e37096654a94d41e34556fd4a9ae6029491109b1e4d9e5b98709"],
    ["/data/question-revision-history.js?release=17.40","7b68094c6777e8db97cc1c4cfb9ebfd8a2932a4981db58151032a05ad3b0879e"],
    ["/js/question-revisions.js?v=17.27","855d5deb204150997ca2efbb46e2629535c4ed3c80d7371e85623cb7712ae6b4"],
    ["/data/topics.js?release=17.40","1f56ec054e6e870052e895ff023ec4142a2ecd8e40dd261a28b75c14a0654cbe"],
  ]],
  ['nefroquest-v17.39', [
    ["/offline.html","3ee7cca153bfb5191434f02e37456be490684369db96d6eef125837b7554522f"],
    ["/js/answer-presentation.js?v=16.09","3f6b509ad3f1a8a71f259837a358eb0e6f6ac34f0478bee36a6fa4f44a506a1e"],
    ["/data/question-revision-manifest.js?release=17.39","39ecc61e38c03f7fbb8fce53517ed66389558eab059edd1eb5718fb3c087bbf6"],
    ["/data/question-revision-history.js?release=17.32","8d7040070f9b302ab1d4c8addf67e61b7b7577fdd2312c7cc4302174bd6e954d"],
    ["/js/question-revisions.js?v=17.27","855d5deb204150997ca2efbb46e2629535c4ed3c80d7371e85623cb7712ae6b4"],
    ["/data/topics.js?release=17.32","0f12b34e445d904c72e616a548f8c204d512041ed4550307ed2961a7216f05f8"],
  ]],
  ['nefroquest-v17.37', [
    ["/offline.html","c815cc8c44f0fa9982756ba1404944bc1a287336d3de117e8e57dba1cd46fab0"],
    ["/js/answer-presentation.js?v=16.09","3f6b509ad3f1a8a71f259837a358eb0e6f6ac34f0478bee36a6fa4f44a506a1e"],
    ["/data/question-revision-manifest.js?release=17.37","8c9849f5ed1ce68d5bbde1621673b5ce7edc41704950ac9a92de24d63f2205ab"],
    ["/data/question-revision-history.js?release=17.32","8d7040070f9b302ab1d4c8addf67e61b7b7577fdd2312c7cc4302174bd6e954d"],
    ["/js/question-revisions.js?v=17.27","855d5deb204150997ca2efbb46e2629535c4ed3c80d7371e85623cb7712ae6b4"],
    ["/data/topics.js?release=17.32","0f12b34e445d904c72e616a548f8c204d512041ed4550307ed2961a7216f05f8"],
  ]],
  ['nefroquest-v17.34', [
    ["/offline.html","a9158e983783203d22c98ed58b08c7e55bb36b7d49e9559c29567253c5ee29a6"],
    ["/js/answer-presentation.js?v=16.09","3f6b509ad3f1a8a71f259837a358eb0e6f6ac34f0478bee36a6fa4f44a506a1e"],
    ["/data/question-revision-manifest.js?release=17.34","dd8e82fccffdba3a50f9fe853732c84fa84717313d2282a923f8bfe77bde5b08"],
    ["/data/question-revision-history.js?release=17.32","8d7040070f9b302ab1d4c8addf67e61b7b7577fdd2312c7cc4302174bd6e954d"],
    ["/js/question-revisions.js?v=17.27","855d5deb204150997ca2efbb46e2629535c4ed3c80d7371e85623cb7712ae6b4"],
    ["/data/topics.js?release=17.32","0f12b34e445d904c72e616a548f8c204d512041ed4550307ed2961a7216f05f8"],
  ]],
];

const OFFLINE_PREFIX = '/__nq_offline_bundle__/';
const OFFLINE_CACHE_PREFIX = 'nefroquest-offline-bundle-';
const offlineId = files => files[0][1];
const offlineKey = (id, item) => OFFLINE_PREFIX + id + '/' + item;
const offlineCacheName = id => OFFLINE_CACHE_PREFIX + id;
const currentOfflineId = offlineId(OFFLINE_FILES);
const OFFLINE_CLEAN_PATH = '/offline';
const offlinePaths = new Set(OFFLINE_FILES.map(([url]) => url.split('?')[0]));

async function verifiedOfflineResponse(response, hash) {
  if (!response?.ok || response.status !== 200 || response.redirected) return false;
  const digest = await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer());
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('') === hash;
}

async function readOfflineBundle(id, knownCache) {
  try {
    if (!knownCache && !await caches.has(offlineCacheName(id))) return null;
    const cache = knownCache || await caches.open(offlineCacheName(id));
    const marker = await cache.match(offlineKey(id, 'ready'));
    if (!marker) return null;
    const files = await marker.json();
    if (!Array.isArray(files) || files.length !== OFFLINE_FILES.length || offlineId(files) !== id
      || !files.every((pair, i) => Array.isArray(pair) && typeof pair[0] === 'string'
        && pair[0].split('?')[0] === OFFLINE_FILES[i][0].split('?')[0] && /^[0-9a-f]{64}$/.test(pair[1]))) return null;
    const entries = await Promise.all(files.map((_, index) => cache.match(offlineKey(id, index))));
    return entries.every(Boolean) ? { id, files, cache, entries } : null;
  } catch (_) { return null; }
}

async function previousOfflineIds() {
  // CacheStorage.keys mantém a ordem de criação. Não abra caches alheios.
  return (await caches.keys()).reverse().filter(name => name.startsWith(OFFLINE_CACHE_PREFIX))
    .map(name => name.slice(OFFLINE_CACHE_PREFIX.length))
    .filter(id => id !== currentOfflineId && /^[0-9a-f]{64}$/.test(id));
}

async function previousOfflineBundle() {
  for (const id of await previousOfflineIds()) {
    const bundle = await readOfflineBundle(id);
    if (bundle) return bundle;
  }
  return null;
}

// A primeira visita já carregou vários scripts antes de registrar o worker.
// Só tente a URL exata do pacote atual. Ausência ou falha não bloqueia a rede.
async function cachedOfflineScript(path, hash) {
  if (!path.includes('.js?')) return null;
  try {
    const response = await fetch(path, {
      cache: 'only-if-cached', mode: 'same-origin', redirect: 'error',
      signal: AbortSignal.timeout(2000),
    });
    if (await verifiedOfflineResponse(response, hash)) return response;
  } catch (_) { /* cache ausente, indisponível ou ilegível */ }
  return null;
}

async function saveOfflineBundle(files, obtain, previous) {
  const id = offlineId(files);
  try {
    const cache = await caches.open(offlineCacheName(id));
    const ready = await readOfflineBundle(id, cache);
    if (ready) return ready;
    // Enquanto incompleto, cada entrada fica sob um endereço privado. O
    // worker anterior usa caches.match global para os endereços canônicos.
    await cache.delete(offlineKey(id, 'ready'));
    for (let index = 0; index < files.length; index++) {
      const [path, hash] = files[index];
      const key = offlineKey(id, index);
      const staged = await cache.match(key);
      if (await verifiedOfflineResponse(staged, hash)) continue;
      // Reutilize apenas bytes verificados, inclusive do pacote privado.
      const match = previous?.files.findIndex(([, digest]) => digest === hash) ?? -1;
      let response = match >= 0 ? previous.entries[match].clone() : null;
      if (response && !await verifiedOfflineResponse(response, hash)) response = null;
      if (!response && files === OFFLINE_FILES) response = await cachedOfflineScript(path, hash);
      if (!response) {
        response = await obtain(path);
        if (!await verifiedOfflineResponse(response, hash)) return null;
      }
      await cache.put(key, response);
    }
    await cache.put(offlineKey(id, 'ready'), new Response(JSON.stringify(files)));
    return await readOfflineBundle(id, cache);
  } catch (_) { return null; } // quota, rede ou digest: não promove o pacote
}

async function migrateOfflineBundle() {
  const previous = await previousOfflineBundle();
  if (previous) return previous;
  // Nunca misture gerações. Aceite apenas um conjunto completo e verificado,
  // começando pela versão pública mais recente que o browser tiver.
  for (const [cacheName, files] of OFFLINE_LEGACY_BUNDLES) {
    if (!await caches.has(cacheName)) continue;
    const cache = await caches.open(cacheName);
    const bundle = await saveOfflineBundle(files, path => cache.match(path.split('?')[0]));
    if (bundle) return bundle;
  }
  return null;
}

let offlinePreparation;
let lastOfflinePreparation = 0;
function prepareCurrentOfflineBundle(previous) {
  if (offlinePreparation) return offlinePreparation;
  if (Date.now() - lastOfflinePreparation < 5000) return Promise.resolve(null);
  lastOfflinePreparation = Date.now();
  offlinePreparation = saveOfflineBundle(OFFLINE_FILES, async path => {
    const options = { cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(10000) };
    if (path !== '/offline.html') return fetch(path, options);
    // Alguns hosts servem o mesmo documento por /offline. Tente apenas as
    // duas rotas conhecidas, sem seguir redirecionamentos ou pular o digest.
    const direct = await fetch(path, options).catch(() => null);
    return direct?.status === 200 ? direct : fetch(OFFLINE_CLEAN_PATH, options);
  }, previous).finally(() => { offlinePreparation = null; });
  return offlinePreparation;
}

async function offlineStudyResponse(bundle) {
  if (!bundle) {
    return new Response('<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Estudo Offline</title><main><h1>Estudo Offline</h1><p>Reconecte-se para concluir o download das questões. Sua sessão salva não foi alterada.</p><a href="/offline.html">Tentar novamente</a></main></html>', {
      status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }
  let html = await bundle.entries[0].text();
  bundle.files.slice(1).forEach(([path], i) => {
    html = html.replace('src="' + path + '"', 'src="' + offlineKey(bundle.id, i + 1) + '"');
  });
  // Os scripts pedem a identidade do próprio documento, inclusive quando
  // outra versão fica pronta entre a navegação e o último script.
  const headers = new Headers(bundle.entries[0].headers);
  for (const key of ['Content-Length', 'Content-Encoding', 'ETag']) headers.delete(key);
  headers.set('Content-Type', 'text/html; charset=utf-8');
  headers.set('Cache-Control', 'no-store');
  return new Response(html, { headers });
}

async function serveOfflineStudy(event) {
  const current = await readOfflineBundle(currentOfflineId);
  if (current) return offlineStudyResponse(current);
  const previous = await previousOfflineBundle();
  const pending = prepareCurrentOfflineBundle(previous);
  if (previous) {
    // Continue estudando na versão íntegra enquanto a versão nova baixa.
    event.waitUntil(pending);
    return offlineStudyResponse(previous);
  }
  return offlineStudyResponse(await pending);
}

async function serveOfflineScript(path) {
  const m = path.match(/^\/__nq_offline_bundle__\/([0-9a-f]{64})\/([1-9][0-9]*)$/);
  if (m && Number(m[2]) < OFFLINE_FILES.length && await caches.has(offlineCacheName(m[1]))) {
    const cache = await caches.open(offlineCacheName(m[1]));
    if (await cache.match(offlineKey(m[1], 'ready'))) {
      const response = await cache.match(path);
      if (response) return response;
    }
  }
  return new Response('', { status: 404 });
}

// Uma resposta boa da rede continua utilizável se o cache estiver cheio ou
// indisponível. Isso não afeta o selo do Estudo Offline.
async function rememberApplicationAsset(key, response) {
  try {
    const cache = await caches.open(CACHE);
    await cache.put(key, response.clone());
    return cache;
  } catch (_) { return null; }
}

// Até 18.44 o worker ignorava ?v e ?release para o Julgamento, ainda
// sem versão no mapa. ?rev evita a cópia antiga já na primeira navegação.
function assetVersionParameter(path) {
  if (path === '/data/rapid-quiz.js') return 'rev';
  return path.startsWith('/data/') ? 'release' : 'v';
}

function requestedAssetVersion(url) {
  return url.searchParams.get(assetVersionParameter(url.pathname))
    ?? (url.pathname.startsWith('/data/') ? url.searchParams.get('v') : null);
}

function canonicalAssetKey(request, url) {
  if (requestedAssetVersion(url) === null) return request;
  return new Request(url.pathname, { method: 'GET', credentials: 'same-origin' });
}

async function canonicalizeVersionedAssetEntries(cache) {
  const requests = await cache.keys();
  await Promise.all(requests.map(async request => {
    const url = new URL(request.url);
    if (url.origin !== location.origin || requestedAssetVersion(url) === null) return;

    const canonicalKey = canonicalAssetKey(request, url);
    const existing = await cache.match(canonicalKey);
    if (!existing) {
      const response = await cache.match(request);
      if (response) await cache.put(canonicalKey, response);
    }
    await cache.delete(request);
  }));
}

async function previousApplicationCache() {
  try {
    const name = (await caches.keys()).reverse().find(key =>
      key !== CACHE && /^nefroquest-v\d+\.\d+$/.test(key));
    if (name) return await caches.open(name);
  } catch { /* a instalação pode continuar pela rede */ }
}

// A chave local não inclui a versão. Mesmo com a URL certa, uma prévia
// ou uma cópia incompleta pode conter bytes de outra publicação.
async function verifiedAsset(response, path, url) {
  if (response?.url !== new URL(url, location.origin).href) return false;
  const expected = path.endsWith('.css')
    ? /^text\/css(?:;|$)/i
    : /^(?:application|text)\/(?:x-)?(?:java|ecma)script(?:;|$)/i;
  return expected.test(response.headers.get('content-type') || '')
    && verifiedOfflineResponse(response, ASSET_SHA256[path]);
}

async function precacheApplication(cache, paths, previous) {
  async function save(path) {
    const version = ASSET_VERSIONS[path];
    const url = version && `${path}?${assetVersionParameter(path)}=${version}`;
    if (!previous || !url || !ASSET_SHA256[path]) {
      const response = url ? await fetch(url) : await fetch(path, { cache: 'no-store' });
      if (response.ok) await cache.put(path, response);
      return;
    }

    let saved;
    try {
      const copy = await previous.match(path);
      if (await verifiedAsset(copy, path, url)) saved = copy;
    } catch { /* O cache anterior é opcional. */ }
    if (!saved) {
      // Não reutilize a mesma cópia rejeitada por meio do cache HTTP.
      saved = await fetch(url, { cache: 'no-store', redirect: 'error' });
      if (!await verifiedAsset(saved, path, url)) return;
    }
    await cache.put(path, saved);
  }

  // Só a atualização materializa os arquivos para conferência. Limite a
  // memória nessa etapa sem enfileirar as requisições da primeira instalação.
  if (!previous) return Promise.allSettled(paths.map(save));
  async function copyNext() {
    while (paths.length) {
      try { await save(paths.pop()); } catch { /* Disponível pela rede ao abrir. */ }
    }
  }
  await Promise.all(Array.from({length: Math.min(8, paths.length)}, copyNext));
}

async function precacheMedia(cache, paths, previous) {
  // Uma mídia opcional lenta não deve prender a instalação, mesmo no primeiro acesso.
  // O prazo é só para a rede. Continue verificando as cópias locais mesmo depois dele.
  const signal = AbortSignal.timeout?.(12000);
  // Limita a memória usada por clone(), verificação e gravação simultâneas.
  async function copyNext() {
    while (paths.length) {
      const path = paths.pop();
      if (previous) {
        try {
          const saved = await previous.match(path);
          if (await verifiedOfflineResponse(saved, MEDIA_SHA256[path])) {
            await cache.put(path, saved);
            continue;
          }
        } catch { /* arquivo antigo ilegível, recarregue-o */ }
      }
      if (signal?.aborted) continue;
      try {
        const fresh = await fetch(path, { cache: 'no-store', redirect: 'error', signal });
        if (await verifiedOfflineResponse(fresh, MEDIA_SHA256[path])) await cache.put(path, fresh);
      } catch { /* a mídia opcional continua disponível sob demanda */ }
    }
  }
  await Promise.all(Array.from({length: Math.min(6, paths.length)}, copyNext));
}

// A navegação da atualização foi atendida pelo worker anterior. Antes de
// aposentar o cache dele, preserve apenas o HTML exato da release atual.
async function preserveGamePage(cache, openingGame = false) {
  try {
    const previous = await previousApplicationCache();
    const page = await previous?.match('/jogar/');
    // Na primeira visita a navegação ainda não passa por este worker.
    // Prepare só a página do jogo, sem repetir o download para quem entrou
    // diretamente no Estudo Offline.
    if (!page && !openingGame) {
      const tabs = await self.clients.matchAll({type: 'window', includeUncontrolled: true});
      if (!tabs.some(tab => new URL(tab.url).pathname === '/jogar/')) return;
    }
    const keys = new Set((await cache.keys()).map(request => request.url));
    if (STATIC_ASSETS.some(path => /\.(?:css|js)$/.test(path) && !keys.has(location.origin + path))) return;

    const url = new URL('/jogar/', location.origin).href;
    const valid = response => response?.url === url
      && /^text\/html(?:;|$)/i.test(response.headers.get('content-type') || '')
      && verifiedOfflineResponse(response, GAME_HTML_SHA256);
    if (await valid(page)) {
      await cache.put('/jogar/', page);
      return;
    }

    // Nunca transfira consultas, redirecionamentos ou uma página de outra versão.
    const fresh = await fetch('/jogar/', {
      cache: 'no-store', credentials: 'omit', redirect: 'error',
      referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(2500),
    });
    if (await valid(fresh)) await cache.put('/jogar/', fresh);
  } catch (_) { /* O Estudo Offline continua disponível. */ }
}

// Ao voltar à rede pelo atalho, a resposta original inclui a consulta.
// Reponha apenas a página limpa da versão ativa, sem atrasar a navegação.
async function repairGamePage() {
  try {
    const cache = await caches.open(CACHE);
    if (!await cache.match('/jogar/') && await readOfflineBundle(currentOfflineId)) {
      await preserveGamePage(cache, true);
    }
  } catch { /* A página online continua utilizável se não houver espaço local. */ }
}

let installOfflineReady;
self.addEventListener('install', e => {
  installOfflineReady = (async () => {
    let previous;
    try { previous = await migrateOfflineBundle(); } catch (_) { /* cache indisponível */ }
    const current = await prepareCurrentOfflineBundle(previous);
    if (!current && !previous) throw new Error('Nenhum pacote de Estudo Offline íntegro.');
    return current;
  })();
  e.waitUntil(installOfflineReady.then(async () => {
    const cache = await caches.open(CACHE).catch(() => null);
    const assets = STATIC_ASSETS.filter(path => !offlinePaths.has(path));
    const previous = cache && await previousApplicationCache();
    const media = cache && precacheMedia(cache, assets.filter(path => MEDIA_SHA256[path]), previous);
    if (cache) await precacheApplication(cache, assets.filter(path => !MEDIA_SHA256[path]), previous);
    await media;
    await self.skipWaiting();
  }));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE).catch(() => null);
    const current = await readOfflineBundle(currentOfflineId);
    if (current && cache) {
      await Promise.allSettled(current.files.slice(1).map(([path], i) =>
        cache.put(path.split('?')[0], current.entries[i + 1])));
    }
    if (cache) await canonicalizeVersionedAssetEntries(cache).catch(() => {});
    if (current && cache) await preserveGamePage(cache);
    // Só aposente gerações antigas após confirmar a atual. Retenha até duas
    // anteriores para navegações que já receberam um documento anterior.
    if (current) {
      let retained = 0;
      for (const id of await previousOfflineIds()) {
        if (retained < 2 && await readOfflineBundle(id)) retained++;
        else await caches.delete(offlineCacheName(id)).catch(() => {});
      }
    }
    // O legado só é removido depois de selar o conjunto atual ou o anterior.
    // Nunca apague caches de outras aplicações da origem.
    await Promise.allSettled((await caches.keys()).filter(name =>
      name !== CACHE && /^nefroquest-v\d+\.\d+$/.test(name)).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', e => {
  if (e.data?.type !== 'SKIP_WAITING') return;
  if (installOfflineReady) {
    // A mensagem não contorna a verificação de prontidão da instalação.
    e.waitUntil(installOfflineReady.then(() => self.skipWaiting()).catch(() => {}));
    return;
  }
  // Após o navegador reiniciar o worker em espera, a promessa em memória sumiu.
  // Só retome a ativação desta instalação com o pacote atual ainda íntegro.
  const worker = self.serviceWorker;
  if (worker?.state === 'installed' && worker === self.registration.waiting) {
    e.waitUntil((async () => {
      const bundle = await readOfflineBundle(currentOfflineId);
      if (!bundle) return;
      const valid = await Promise.all(bundle.entries.map((entry, i) =>
        verifiedOfflineResponse(entry, OFFLINE_FILES[i][1])));
      if (valid.every(Boolean) && worker === self.registration.waiting) await self.skipWaiting();
    })().catch(() => {}));
  }
});

// Um retorno de conta ou pagamento precisa da rede, mesmo com a tela inicial
// já salva. A confirmação por e-mail tem sua própria tela de espera em /confirmar/.
function needsConnection(url) {
  return ['code', 'token_hash', 'access_token', 'refresh_token', 'type', 'error',
    'error_code', 'error_description', 'auth', 'plan', 'payment', 'payment_id',
    'preference_id', 'collection_id', 'collection_status', 'status', 'external_reference',
    'merchant_order_id'].some(key => url.searchParams.has(key));
}

function offlineEntry(requiresNetwork) {
  // Nenhum parâmetro do pedido é copiado para o HTML. A recarga é manual.
  const message = requiresNetwork
    ? 'Reconecte-se e tente abrir este link novamente.'
    : 'Esta tela ainda não está disponível sem internet. Seu progresso foi preservado.';
  return new Response(`<!doctype html><html lang="pt-BR"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Sem conexão · NefroQuest</title>
    <style>
      body{margin:0;display:grid;place-items:center;min-height:100vh;background:#0b121c;color:#ede8d9;font:1.08rem/1.5 system-ui}
      main{max-width:24rem;padding:1.5rem}b{color:#a5dbdf}h1{margin:1.2rem 0 0;font:600 2.25rem Georgia}
      p{margin:.6rem 0 1.5rem;color:#cad7df}button,a{display:inline-block;padding:.85rem 1rem}
      button{border:none;border-radius:.4rem;font:inherit;font-weight:650;color:#151927;background:#efd285;cursor:pointer}
      a{color:#a5dbdf;text-underline-offset:.2em} :focus-visible{outline:3px solid #fff;outline-offset:3px}
    </style><main><b>NefroQuest</b><h1>Sem conexão</h1><p>${message}</p>
    <button type="button" onclick="location.reload()">Tentar novamente</button>
    ${requiresNetwork ? '' : '<a href="/offline.html">Estudo Offline</a>'}</main></html>`, {
    status: 503, headers: {
      'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
    },
  });
}

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;

  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  if (url.pathname === '/clear-cache.html') return;
  if (url.pathname === '/version.json') return;
  if (url.pathname.startsWith(OFFLINE_PREFIX)) {
    e.respondWith(serveOfflineScript(url.pathname));
    return;
  }
  if (url.pathname === '/offline.html' || url.pathname === OFFLINE_CLEAN_PATH) {
    e.respondWith(serveOfflineStudy(e));
    return;
  }
  // Filmes usam respostas HTTP Range (206), que Cache.put nao aceita.
  // Deixe o navegador transmitir e buscar trechos sem interceptar a midia.
  if (url.pathname.startsWith('/assets/cinema/') && url.pathname.endsWith('.mp4')) return;

  // Uma imagem decorativa pendente em outra aba pode reter o worker antigo
  // até o fim da resposta. Deixe o cache HTTP cuidar das imagens sob demanda.
  if (e.request.mode !== 'navigate' && url.pathname.startsWith('/assets/')
      && /\.(?:webp|jpe?g|png)$/i.test(url.pathname) && !STATIC_ASSETS.includes(url.pathname)) return;

  // HTML e navegação → network-first com fallback para offline.html
  const isNav = e.request.mode === 'navigate'
    || url.pathname.endsWith('.html')
    || url.pathname === '/';

  if (isNav) {
    // A chave canônica sozinha não remove a URL original de Response.url.
    // Só grave documentos recebidos na rota limpa, sem parâmetros ou desvios.
    const appEntry = ['/', '/index.html', '/jogar/', '/jogar', '/jogar/index.html'].includes(url.pathname);
    const requiresNetwork = appEntry && needsConnection(url);
    const canonicalKey = new Request(url.pathname, { method: 'GET', credentials: 'same-origin' });
    e.respondWith(
      fetch(e.request, { cache: 'no-store' })
        .then(async res => {
          if (res.ok && !url.search && !res.redirected && res.url === canonicalKey.url) {
            await rememberApplicationAsset(canonicalKey, res);
          } else if (url.pathname === '/jogar/' && url.search && !requiresNetwork && res.ok && !res.redirected) {
            e.waitUntil(repairGamePage());
          }
          return res;
        })
          .catch(async () => {
            if (requiresNetwork) return offlineEntry(true);
            const cached = await caches.match(canonicalKey).catch(() => null);
            if (cached) return cached;
            if (appEntry) return offlineEntry(false);
            if (url.pathname === '/confirmar/') {
              // O pré-cache pode ter falhado. Não passe um link de conta ao Estudo Offline.
              return new Response('Sem conexão. Reconecte-se e abra o link do e-mail novamente.', {
                status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' }
              });
            }
            return serveOfflineStudy(e);
          })
    );
    return;
  }

  // Assets estáticos → cache-first (sons, imagens, fontes)
  // `?v=` apenas invalida o navegador/SW; o conteúdo é o mesmo pathname.
  // Usar uma chave canônica evita duplicatas e permite que o precache sem query
  // atenda a URL versionada quando o dispositivo estiver offline.
  const assetCacheKey = canonicalAssetKey(e.request, url);

  // Página mais nova que este Service Worker → não servir o cache dele.
  //
  // A chave canônica descarta a query, então `/js/game.js?v=14.79` e `?v=14.84`
  // apontam para a MESMA entrada. Sendo cache-first, o SW antigo respondia à
  // release nova com o conteúdo velho: HTML novo, JavaScript antigo, na mesma
  // carga. O `activate` até apaga caches de outro nome, mas só depois — a
  // página já montou misturada.
  //
  // A versão pedida na URL vem do HTML, que é network-first e portanto sempre
  // fresco. Se ela não bate com a que ESTE SW conhece, quem está atrasado é o
  // SW: vai à rede e não devolve o que tem guardado. Quando as duas batem, o
  // cache-first continua valendo inteiro — inclusive offline.
  const versaoPedida = requestedAssetVersion(url);
  const versaoConhecida = ASSET_VERSIONS[url.pathname];
  const swDesatualizado = versaoPedida !== null
    && versaoConhecida !== undefined
    && versaoPedida !== versaoConhecida;

  if (swDesatualizado) {
    e.respondWith(
      fetch(e.request, { cache: 'no-store' })
        .then(async res => {
          if (res.ok) {
            // Grava sob a chave canônica para que o próximo acesso — já com o
            // SW novo ativo — encontre o conteúdo certo.
            await rememberApplicationAsset(assetCacheKey, res);
          }
          return res;
        })
        // Sem rede, o cache velho ainda é melhor que falhar: offline, um app
        // coerente com a release anterior vale mais que uma tela em branco.
        .catch(() => caches.match(assetCacheKey).then(c => c || fetch(e.request)))
    );
    return;
  }

  e.respondWith(
    caches.match(assetCacheKey).then(async cached => {
      if (cached) return cached;

      // Compatibilidade com entradas gravadas por versões antigas do SW.
      // Migra no primeiro acesso sem exigir rede.
      if (assetCacheKey !== e.request) {
        const legacy = await caches.match(e.request);
        if (legacy) {
          const cache = await rememberApplicationAsset(assetCacheKey, legacy);
          if (cache) await cache.delete(e.request).catch(() => {});
          return legacy;
        }
      }

      return fetch(e.request).then(async res => {
        if (res.ok) {
          await rememberApplicationAsset(assetCacheKey, res);
        }
        return res;
      }).catch(() => caches.match(assetCacheKey));
    })
  );
});

// ── Web Push notifications ────────────────────────────────────────────────
self.addEventListener('push', e => {
  let data = { title: 'NefroQuest', body: 'Você tem uma novidade!', url: '/jogar/', tag: 'nq-push',
                icon: '/landing/assets/favicon-192x192.png', badge: '/landing/assets/favicon-32x32.png' };
  try { if (e.data) Object.assign(data, e.data.json()); } catch {}
  // Campanhas antigas enviam os caminhos do N: mantém o conteúdo do push e usa a marca Q aprovada.
  const legacyIcon = /^(?:https:\/\/nefroquest\.com)?\/?assets\/images\/(?:favicon-(?:16x16|32x32|180x180|192x192|512x512)\.png|apple-touch-icon\.png)(?:\?.*)?$/;
  if (legacyIcon.test(data.icon)) data.icon = '/landing/assets/favicon-192x192.png';
  if (legacyIcon.test(data.badge)) data.badge = '/landing/assets/favicon-32x32.png';
  e.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body, icon: data.icon, badge: data.badge,
      tag: data.tag, renotify: true, data: { url: data.url }
    })
  );
});

// ── Study reminder via Periodic Background Sync ──────────────────────────
self.addEventListener('periodicsync', e => {
  if (e.tag !== 'nq-study-reminder') return;
  e.waitUntil((async () => {
    // Um evento já enfileirado pode chegar depois de o aparelho cancelar o agendamento.
    const sync = self.registration.periodicSync;
    if (!sync?.getTags || !(await sync.getTags().catch(() => [])).includes(e.tag)) return;
    const key = self.location.origin + '/__nq_preferences__/study-reminder';
    if (!await caches.match(key, { cacheName: 'nq-preferences' }).catch(() => null)) return;
    await self.registration.showNotification('NefroQuest — hora de estudar! 📚', {
      body: 'Mantenha sua sequência de estudos. Uma sessão rápida faz a diferença.',
      icon: '/landing/assets/favicon-192x192.png',
      badge: '/landing/assets/favicon-32x32.png',
      tag: 'nq-study-reminder',
      renotify: false,
      data: { url: '/jogar/' }
    });
  })());
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const target = new URL(e.notification.data?.url || '/jogar/', self.location.origin);
  // Só abre caminhos do próprio site; com o jogo aberto, foca a aba em vez de abrir outra.
  const url = target.origin === self.location.origin ? target.href : new URL('/jogar/', self.location.origin).href;
  e.waitUntil((async () => {
    const open = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    const tab = open.find(c => new URL(c.url).pathname.startsWith('/jogar/'));
    if (tab) {
      await tab.focus();
      if (tab.url !== url && 'navigate' in tab) await tab.navigate(url).catch(() => {});
      return;
    }
    await clients.openWindow(url);
  })());
});
