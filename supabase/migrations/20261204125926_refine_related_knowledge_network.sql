-- Editorial decisions are recorded in docs/content/related-knowledge-review-20261204.json.
begin;

set local lock_timeout = '5s';
select pg_advisory_xact_lock(hashtextextended('theory-knowledge-network', 0));
lock table public.techniques, public.feature_articles, public.theories, public.theory_relations
  in share row exclusive mode;

do $review$
declare
  changes constant jsonb := $catalog$
{
  "techniques": [
    {"id":"master336-002","digest":"b8b64b8011b2c76f0ff240fa1b680cbe","before":{"primary":["kb_388"],"theories":["kb_388","kb_399"]},"after":{"primary":["theory-0e18a383e0ac4b72886692c2f3f789a7"],"theories":["theory-0e18a383e0ac4b72886692c2f3f789a7","theory-ca83cee56af752ff31bbfa2cd2a1975e","kb_388","kb_399"]}},
    {"id":"technique-conversation-open-posture","digest":"ccc5d487ecd48f69121edfac330c3fe0","before":{"primary":["kb_388"],"theories":["kb_388"]},"after":{"primary":["theory-ca83cee56af752ff31bbfa2cd2a1975e","theory-91df43a9496269b621ee4f2590ce0c2a"],"theories":["theory-ca83cee56af752ff31bbfa2cd2a1975e","theory-91df43a9496269b621ee4f2590ce0c2a","kb_388"]}},
    {"id":"technique-listening-open-posture","digest":"201cbd07a39867db0f431cbba843643b","before":{"primary":["kb_388","kb_1007"],"theories":["kb_388","kb_1007"]},"after":{"primary":["theory-0e18a383e0ac4b72886692c2f3f789a7"],"theories":["theory-0e18a383e0ac4b72886692c2f3f789a7","theory-ca83cee56af752ff31bbfa2cd2a1975e","kb_388","kb_1007"]}},
    {"id":"master336-453","digest":"47841e5d8a0b35e554ba9127e971d839","before":{"primary":["kb_388"],"theories":["kb_388","kb_399"]},"after":{"primary":["theory-9d5effe6daaaef1fb2f84933f0a5e64c"],"theories":["theory-9d5effe6daaaef1fb2f84933f0a5e64c","kb_037","kb_388","kb_399"]}},
    {"id":"technique-conversation-gaze","digest":"e471e46e03045c3f4259647a22832132","before":{"primary":["kb_464","kb_388"],"theories":["kb_464","kb_388"]},"after":{"primary":["kb_464"],"theories":["kb_464","theory-9d5effe6daaaef1fb2f84933f0a5e64c"]}},
    {"id":"technique-listening-gaze","digest":"c4f6d937f03400ab809f50562bb94afb","before":{"primary":["kb_388","kb_411"],"theories":["kb_388","kb_411"]},"after":{"primary":["theory-9d5effe6daaaef1fb2f84933f0a5e64c"],"theories":["theory-9d5effe6daaaef1fb2f84933f0a5e64c","kb_411"]}},
    {"id":"master336-003","digest":"3e4c4eeb395e5aee343f283c31846934","before":{"primary":["kb_023","kb_388"],"theories":["kb_023","kb_388","kb_480"]},"after":{"primary":["kb_023","kb_388"],"theories":["kb_023","kb_388","theory-12d0f1b0a943e4a5eff9f540b765bc87"]}},
    {"id":"technique-conversation-smile","digest":"b108f45134e5aa8766a6530e9bbf7ecc","before":{"primary":["kb_388","kb_023"],"theories":["kb_388","kb_023"]},"after":{"primary":["kb_388","kb_023"],"theories":["kb_388","kb_023","theory-12d0f1b0a943e4a5eff9f540b765bc87"]}},
    {"id":"technique-listening-smile","digest":"dec58c733c089eba41479f6f31a42ecb","before":{"primary":["kb_388","kb_411"],"theories":["kb_388","kb_411"]},"after":{"primary":["kb_388","kb_411"],"theories":["kb_388","kb_411","theory-12d0f1b0a943e4a5eff9f540b765bc87"]}},
    {"id":"master336-454","digest":"64996dc5f29bb724ccee6ca4e07c69de","before":{"primary":["kb_001"],"theories":["kb_001","kb_388"]},"after":{"primary":["theory-cabfb9bb76a2ef9d77212d6632da9c94"],"theories":["theory-cabfb9bb76a2ef9d77212d6632da9c94","kb_001","kb_388"]}},
    {"id":"technique-conversation-pace","digest":"d1993b8c7e745ddcbf9d4ab17e724d89","before":{"primary":["kb_390","kb_015"],"theories":["kb_390","kb_015"]},"after":{"primary":["kb_390","kb_015"],"theories":["kb_390","kb_015","theory-076f03a0007bf4df0c626d311a122fa2"]}},
    {"id":"technique-listening-pace","digest":"a12e8196cbac33a4d649ad7ddc4b7fc3","before":{"primary":["kb_416","kb_390"],"theories":["kb_416","kb_390"]},"after":{"primary":["kb_416","kb_390"],"theories":["kb_416","kb_390","theory-cabfb9bb76a2ef9d77212d6632da9c94"]}},
    {"id":"technique-impression-personal-space","digest":"d8427fad00958f20bce998459628a359","before":{"primary":["personal-space"],"theories":["personal-space","kb_434"]},"after":{"primary":["personal-space"],"theories":["personal-space","kb_1007","kb_434"]}},
    {"id":"technique-78313854-0129-41a7-8784-b7af75078595","digest":"288deff493dc9e5e860517083f9c69a3","before":{"primary":[],"theories":[]},"after":{"primary":["kb_789","theory-0560d09285c2a901cfa1c22ffa659158"],"theories":["kb_789","theory-0560d09285c2a901cfa1c22ffa659158","kb_458"]}},
    {"id":"technique-conversation-deepen-disclosure","digest":"3b6a5b77cafb26df9ca394016d2aa05b","before":{"primary":["kb_009","kb_008"],"theories":["kb_009","kb_008"]},"after":{"primary":["theory-0e056e2db30de806ddc435864bcca8a9","kb_009"],"theories":["theory-0e056e2db30de806ddc435864bcca8a9","kb_009","kb_008"]}},
    {"id":"technique-listening-backchannel","digest":"b555ea1ca42e44daee4eadc4d4014f8f","before":{"primary":["kb_406","kb_412"],"theories":["kb_406","kb_412"]},"after":{"primary":["kb_406","kb_412"],"theories":["kb_406","kb_412","theory-5d38ee02af435fd1eb77fab56aee1743"]}},
    {"id":"technique-listening-informed-questions","digest":"16dfc105ce2bfb040494757dceee16f4","before":{"primary":["kb_407"],"theories":["kb_407"]},"after":{"primary":["kb_407"],"theories":["kb_407","kb_789"]}},
    {"id":"technique-listening-understand-without-agreeing","digest":"fc209ee4f3196c35d758f8ebe8356e71","before":{"primary":["kb_406","kb_411"],"theories":["kb_406","kb_411"]},"after":{"primary":["theory-fbbe6bfafdad6c1f2911b571eb29f38f","kb_411"],"theories":["theory-fbbe6bfafdad6c1f2911b571eb29f38f","kb_411","kb_406"]}},
    {"id":"master336-031","digest":"bdd7dc53a3cb3308299b97d7ef308e5b","before":{"primary":["kb_406"],"theories":["kb_406","kb_928"]},"after":{"primary":["theory-0f39c326393d8409ea90c2ec7c44ccbe","kb_406"],"theories":["theory-0f39c326393d8409ea90c2ec7c44ccbe","kb_406","kb_928"]}},
    {"id":"master336-033","digest":"c9167fa7ba21930c414cbbb6f2998ec3","before":{"primary":["kb_404"],"theories":["kb_404","kb_227","kb_405","kb_411","kb_928"]},"after":{"primary":["kb_404"],"theories":["kb_404","theory-fbbe6bfafdad6c1f2911b571eb29f38f","kb_405","kb_411","kb_928"]}},
    {"id":"master336-030","digest":"d2d97a1d02228463c5269a82e264d010","before":{"primary":["kb_412"],"theories":["kb_412","kb_1121"]},"after":{"primary":["theory-76a6b0d32448eb718b96396c7a32f2ca"],"theories":["theory-76a6b0d32448eb718b96396c7a32f2ca","kb_412","kb_1121"]}},
    {"id":"master336-337","digest":"fa70c198eb8b95832c2a950aa2c78591","before":{"primary":["kb_412"],"theories":["kb_412"]},"after":{"primary":["theory-76a6b0d32448eb718b96396c7a32f2ca"],"theories":["theory-76a6b0d32448eb718b96396c7a32f2ca","kb_412"]}},
    {"id":"master336-103","digest":"9d4bbadab8b9cc7efb28f888320650bc","before":{"primary":["kb_092"],"theories":["kb_092"]},"after":{"primary":["kb_092"],"theories":["kb_092","theory-6917525f137fdbd88ddb8e25fac8d477"]}},
    {"id":"master336-109","digest":"1b543e8a4fec30be13e1a95cfbcc89f4","before":{"primary":["kb_081","kb_082"],"theories":["kb_081","kb_082","kb_351"]},"after":{"primary":["kb_081","kb_082"],"theories":["kb_081","kb_082","theory-278edfe845dfcc2fe053bed9b28f1c05","kb_351"]}},
    {"id":"master336-127","digest":"c279e5a36d5d76ba4c97de9059c2bfc6","before":{"primary":["kb_009"],"theories":["kb_009"]},"after":{"primary":["kb_009"],"theories":["kb_009","theory-0e056e2db30de806ddc435864bcca8a9","theory-edec7f8eee8c460a18fa369b9e1a0e87"]}},
    {"id":"master336-128","digest":"f7580669d4df78f17d71f82f1cb3a934","before":{"primary":["kb_031"],"theories":["kb_031","kb_030","kb_499"]},"after":{"primary":["kb_031"],"theories":["kb_031","kb_480","kb_030","kb_499"]}},
    {"id":"master336-129","digest":"069895e01e31f8f0d739b94f3e26edca","before":{"primary":["kb_039","kb_040"],"theories":["kb_039","kb_040","kb_428"]},"after":{"primary":["kb_039","kb_040"],"theories":["kb_039","kb_040","theory-37939346519d17b13cedb672168dad92","kb_428"]}},
    {"id":"master336-130","digest":"1455bfce141971558b6f33bd6c5d0693","before":{"primary":["kb_045","kb_053"],"theories":["kb_045","kb_053","kb_935","theory-8bc430c4-f80e-4e74-bb04-aca4a0d9c8bf"]},"after":{"primary":["kb_045","kb_053"],"theories":["kb_045","kb_053","theory-ca3dc70fa3e87b703cebedabe77fec06","theory-8bc430c4-f80e-4e74-bb04-aca4a0d9c8bf"]}},
    {"id":"master336-142","digest":"e89e528b58aa5c9a8a561b9000c12d85","before":{"primary":["kb_038"],"theories":["kb_038"]},"after":{"primary":["theory-0e056e2db30de806ddc435864bcca8a9"],"theories":["theory-0e056e2db30de806ddc435864bcca8a9","kb_038"]}},
    {"id":"master336-154","digest":"b121e227c049d212891b779de465034f","before":{"primary":["kb_487","kb_939"],"theories":["kb_487","kb_939","kb_073"]},"after":{"primary":["kb_487","kb_939"],"theories":["kb_487","kb_939","theory-fd83d26d3e3752d62c7ed1ba8348c41c","kb_073"]}},
    {"id":"master336-195","digest":"20079f9af18144e7cf90fdb1743d08ed","before":{"primary":["kb_493"],"theories":["kb_493","kb_745"]},"after":{"primary":["theory-a92999ad3cb2f8a8c6cbd3705310756a"],"theories":["theory-a92999ad3cb2f8a8c6cbd3705310756a","kb_493","kb_745"]}},
    {"id":"master336-275","digest":"2398cee1deca0fced18edb468ff4be26","before":{"primary":["kb_559","kb_258"],"theories":["kb_559","kb_258","kb_606"]},"after":{"primary":["kb_1006"],"theories":["kb_1006","kb_559","kb_258","kb_606"]}},
    {"id":"master336-276","digest":"c388b472de6ddf943383e46c500b2f22","before":{"primary":["kb_257"],"theories":["kb_257","kb_403"]},"after":{"primary":["kb_257"],"theories":["kb_257","theory-7566302718c8cf692be8f766cbbaf23e","kb_403"]}},
    {"id":"master336-277","digest":"d5539ba090c8c56499533d08e7a31525","before":{"primary":["kb_433"],"theories":["kb_433","kb_257"]},"after":{"primary":["kb_433"],"theories":["kb_433","theory-7e2691ff1cb54dd86a446e4268165d83","kb_257"]}},
    {"id":"master336-268","digest":"9277d81659cc7109248a0f2a4251f3b4","before":{"primary":["kb_520"],"theories":["kb_520","kb_833","kb_1119"]},"after":{"primary":["theory-f90e79bc8efab7feb061ab4343d3b369"],"theories":["theory-f90e79bc8efab7feb061ab4343d3b369","kb_520","kb_833","kb_1119"]}},
    {"id":"master336-285","digest":"4d631003968f29c28df241ed60243e23","before":{"primary":["kb_552"],"theories":["kb_552","kb_519"]},"after":{"primary":["kb_290"],"theories":["kb_290","kb_552","kb_519"]}},
    {"id":"master336-400","digest":"49e56f184a75d627af81546638ffb23b","before":{"primary":["kb_789"],"theories":["kb_789","kb_493","kb_1051"]},"after":{"primary":["kb_789"],"theories":["kb_789","theory-5cf64ff824211e3b98f2081e79ad9f4a","kb_493","kb_1051"]}},
    {"id":"master336-406","digest":"41a6aab519035ec1019ec60c7663def9","before":{"primary":["kb_935"],"theories":["kb_935","kb_986","kb_1140"]},"after":{"primary":["kb_935"],"theories":["kb_935","theory-5cf64ff824211e3b98f2081e79ad9f4a","kb_986","kb_1140"]}},
    {"id":"master336-420","digest":"8d5bd923ecfe03c0eb7e7dc940f874ac","before":{"primary":["kb_045"],"theories":["kb_045","kb_044","kb_596"]},"after":{"primary":["kb_045"],"theories":["kb_045","theory-ac93db18cbf693a13354a6ccd92e2595","kb_044","kb_596"]}},
    {"id":"technique-keep-personal-resources-private","digest":"7a5d05922550b990a2dcc80dbd4325ae","before":{"primary":["kb_447","kb_092"],"theories":["kb_447","kb_092","kb_566","kb_081"]},"after":{"primary":["kb_447","kb_092"],"theories":["kb_447","kb_092","theory-0e056e2db30de806ddc435864bcca8a9","kb_081"]}},
    {"id":"technique-workplace-discretion","digest":"5dc693e46ac5aeed95ffb9263d4b01af","before":{"primary":["kb_447","kb_111"],"theories":["kb_447","kb_111","kb_402"]},"after":{"primary":["kb_447","kb_111"],"theories":["kb_447","kb_111","theory-0e056e2db30de806ddc435864bcca8a9","kb_402"]}}
  ],
  "features": [
    {"id":"five-guidelines","digest":"15cec743db656c85cb59b0615ee51e13","before":{"techniques":["master336-109","master336-004","master336-262","master336-350","master336-275"],"theories":["kb_079","kb_402","kb_553","kb_559","kb_280","kb_290"],"articles":["788e744e-3659-4876-bcd3-b2d9bffbd92d"]},"after":{"techniques":["master336-109","master336-028","master336-275","master336-285","master336-329"],"theories":["kb_258","kb_402","kb_1006","kb_290","kb_520"],"articles":["788e744e-3659-4876-bcd3-b2d9bffbd92d","7c9f6bc0-a0cb-47ff-90a2-023858908136"]}},
    {"id":"8a718f9d-e1c0-4bd0-8e7d-fae669f935a6","digest":"8cf211d874ff61ed6b121c031c0ef22e","before":{"techniques":["master336-266","master336-326","master336-331"],"theories":["kb_909","kb_266","kb_910","kb_585","kb_735"],"articles":["788e744e-3659-4876-bcd3-b2d9bffbd92d"]},"after":{"techniques":["master336-266","master336-264","master336-326","master336-331"],"theories":["kb_909","kb_266","kb_910","theory-6e95fc913fd786223ef9348722a493b2"],"articles":["788e744e-3659-4876-bcd3-b2d9bffbd92d","life-turning-thirty","life-feeling-behind"]}},
    {"id":"788e744e-3659-4876-bcd3-b2d9bffbd92d","digest":"70d59635d3eaf667da34ae537b129dc4","before":{"techniques":["master336-308","master336-312","master336-315","master336-319","master336-320"],"theories":["kb_246","kb_249","kb_587","kb_333","kb_243"],"articles":["five-guidelines","8a718f9d-e1c0-4bd0-8e7d-fae669f935a6"]},"after":{"techniques":["master336-312","master336-315","master336-319","master336-320"],"theories":["kb_241","theory-a3cca8fa110d973172c35f9869830cfe","kb_246","kb_262"],"articles":["five-guidelines","8a718f9d-e1c0-4bd0-8e7d-fae669f935a6","life-the-life-not-chosen"]}},
    {"id":"7c1d3cde-175e-4b0c-8578-a176205bdf58","digest":"8bde190c7a48e96e481f54af9fdad2bb","before":{"techniques":["master336-006","master336-281","master336-286"],"theories":["kb_478","kb_736","kb_568","kb_029"],"articles":[]},"after":{"techniques":["technique-conversation-stay-present","master336-281","master336-286"],"theories":["kb_478","kb_736","kb_568"],"articles":["bc06fb24-48bd-448e-b884-5fb90280431c","7c9f6bc0-a0cb-47ff-90a2-023858908136"]}},
    {"id":"8d68ea00-3cc0-4172-85e5-2e68d17e3a8b","digest":"ffe8d37474a384d028a185d9a3d1ad2e","before":{"techniques":[],"theories":[],"articles":[]},"after":{"techniques":["master336-275","master336-276","master336-322"],"theories":["kb_1006","kb_258","kb_045"],"articles":["life-school-hierarchy","life-belonging-after-retirement"]}},
    {"id":"7c9f6bc0-a0cb-47ff-90a2-023858908136","digest":"29fff7dd938b3385550173f36ab003ff","before":{"techniques":[],"theories":[],"articles":[]},"after":{"techniques":["master336-285","master336-327","master336-328","master336-281"],"theories":["kb_290","kb_287","kb_082"],"articles":["five-guidelines","7c1d3cde-175e-4b0c-8578-a176205bdf58","227a541a-57fe-40fc-8557-ec0c85a1fa98"]}},
    {"id":"227a541a-57fe-40fc-8557-ec0c85a1fa98","digest":"cd35c0cfb64944781d812bf4ef9b6ebb","before":{"techniques":[],"theories":[],"articles":[]},"after":{"techniques":["master336-266","master336-179","master336-279","technique-listening-understand-without-agreeing"],"theories":["kb_520","kb_574","kb_287"],"articles":["7c9f6bc0-a0cb-47ff-90a2-023858908136","cf5636f9-9e7d-40f6-afdd-47f74a860e3b"]}},
    {"id":"cf5636f9-9e7d-40f6-afdd-47f74a860e3b","digest":"a7df6a181948888ca3b5ab8433ab5a20","before":{"techniques":[],"theories":[],"articles":[]},"after":{"techniques":["master336-250","master336-252","master336-259","master336-263"],"theories":["kb_520","kb_268","kb_266"],"articles":["227a541a-57fe-40fc-8557-ec0c85a1fa98","life-guilt-about-rest"]}},
    {"id":"bc06fb24-48bd-448e-b884-5fb90280431c","digest":"0aaa8cc32dc1aac945b88a7fe2db7d9f","before":{"techniques":[],"theories":[],"articles":[]},"after":{"techniques":["technique-conversation-stay-present","master336-006","master336-353"],"theories":["kb_478","kb_227","kb_996"],"articles":["7c1d3cde-175e-4b0c-8578-a176205bdf58","23611495-f4f1-402f-837c-65ec235c498a"]}},
    {"id":"23611495-f4f1-402f-837c-65ec235c498a","digest":"e5a49b2cf29565d04fe3fb9ddba18df7","before":{"techniques":[],"theories":[],"articles":[]},"after":{"techniques":["master336-103","master336-128","master336-277","technique-listening-purpose"],"theories":["kb_480","theory-55ed9f6337b8f1e8ff1a6a970fee0c68","theory-7e2691ff1cb54dd86a446e4268165d83","theory-6917525f137fdbd88ddb8e25fac8d477","kb_410"],"articles":["bc06fb24-48bd-448e-b884-5fb90280431c","life-loneliness-in-marriage"]}},
    {"id":"life-belonging-after-retirement","digest":"24bb3f8f441d7257748a97064c1d6fb5","before":{"techniques":[],"theories":[],"articles":[]},"after":{"techniques":["master336-262","master336-109","master336-322"],"theories":["kb_258","kb_1006","kb_564"],"articles":["8d68ea00-3cc0-4172-85e5-2e68d17e3a8b"]}},
    {"id":"life-doubting-your-choice-of-partner","digest":"4c3279e0183c83e51fc9c7d3f188d370","before":{"techniques":[],"theories":[],"articles":[]},"after":{"techniques":["master336-308","master336-300"],"theories":["kb_586","kb_234"],"articles":["life-the-life-not-chosen"]}},
    {"id":"life-fear-of-an-unchanged-life","digest":"6fc4f3702f610b635bc9a59201361eba","before":{"techniques":[],"theories":[],"articles":[]},"after":{"techniques":["master336-280","master336-325"],"theories":["kb_287","theory-f90e79bc8efab7feb061ab4343d3b369"],"articles":["life-unfinished-life-regrets","life-third-year-at-work"]}},
    {"id":"life-fear-of-losing-youth","digest":"b420d7be2eada7d3990c45bbb637ff75","before":{"techniques":[],"theories":[],"articles":[]},"after":{"techniques":["master336-264","master336-252"],"theories":["kb_234","kb_909"],"articles":["life-missing-out-on-youth"]}},
    {"id":"life-feeling-behind","digest":"7167d2b0afefd13bdb0f60883370dc49","before":{"techniques":[],"theories":[],"articles":[]},"after":{"techniques":["master336-266","master336-268"],"theories":["kb_266","kb_909","kb_566"],"articles":["8a718f9d-e1c0-4bd0-8e7d-fae669f935a6","life-turning-thirty","life-friends-getting-married"]}},
    {"id":"life-freedom-after-parenthood","digest":"bf5b774f70f2c9ca80ca9021fcd357f3","before":{"techniques":[],"theories":[],"articles":[]},"after":{"techniques":["master336-108","master336-262"],"theories":["kb_939","theory-fd83d26d3e3752d62c7ed1ba8348c41c"],"articles":["life-married-life-expectations"]}},
    {"id":"life-friends-getting-married","digest":"299fc8fce544df813c082d8cbba4c6ae","before":{"techniques":[],"theories":[],"articles":[]},"after":{"techniques":["master336-266","master336-122"],"theories":["kb_909","kb_266"],"articles":["life-feeling-behind","life-outgrowing-old-friends"]}},
    {"id":"life-friendship-after-graduation","digest":"32733520747a91ca6de36778bf32869c","before":{"techniques":[],"theories":[],"articles":[]},"after":{"techniques":["master336-122","master336-024","master336-260"],"theories":["theory-95301ad9cd0eb9637ccaf990cc69153b","kb_564"],"articles":["life-outgrowing-old-friends"]}},
    {"id":"life-group-exclusion","digest":"e5a9d047a84665767c4b1fbd7897237b","before":{"techniques":[],"theories":[],"articles":[]},"after":{"techniques":["master336-109","master336-278","master336-136"],"theories":["kb_058","theory-278edfe845dfcc2fe053bed9b28f1c05"],"articles":["life-school-hierarchy"]}},
    {"id":"life-guilt-about-rest","digest":"ecfab7221fdc4c6a62a6063baef21f31","before":{"techniques":[],"theories":[],"articles":[]},"after":{"techniques":["master336-108","master336-281"],"theories":["kb_540","kb_266"],"articles":["cf5636f9-9e7d-40f6-afdd-47f74a860e3b"]}},
    {"id":"life-impostor-syndrome","digest":"21a122eeac92db2e2dc1e7e9dd7d1c89","before":{"techniques":[],"theories":[],"articles":[]},"after":{"techniques":["master336-113","master336-311"],"theories":["kb_727","kb_266"],"articles":["life-wanting-to-be-someone"]}},
    {"id":"life-loneliness-in-marriage","digest":"ce6688f54a66c7f02e17c30f250aaf72","before":{"techniques":[],"theories":[],"articles":[]},"after":{"techniques":["master336-049","technique-conversation-deepen-disclosure","technique-listening-purpose"],"theories":["theory-0e056e2db30de806ddc435864bcca8a9","theory-edec7f8eee8c460a18fa369b9e1a0e87"],"articles":["23611495-f4f1-402f-837c-65ec235c498a","life-married-life-expectations"]}},
    {"id":"life-married-life-expectations","digest":"1d4bdbc838869fa80e3bbf1c93b17123","before":{"techniques":[],"theories":[],"articles":[]},"after":{"techniques":["master336-154","master336-129"],"theories":["theory-02b49a02265e71a6b0624f574b496b07","kb_939"],"articles":["life-freedom-after-parenthood","life-loneliness-in-marriage"]}},
    {"id":"life-missing-out-on-youth","digest":"0b9b9f45a740607a2788e94e4ad13a48","before":{"techniques":[],"theories":[],"articles":[]},"after":{"techniques":["master336-280","master336-308"],"theories":["kb_266","kb_586"],"articles":["life-fear-of-losing-youth","life-unfinished-life-regrets"]}},
    {"id":"life-outgrowing-old-friends","digest":"8b38208b630d3f1692a98b6d9d302c9f","before":{"techniques":[],"theories":[],"articles":[]},"after":{"techniques":["master336-122","master336-105"],"theories":["theory-278edfe845dfcc2fe053bed9b28f1c05","theory-95301ad9cd0eb9637ccaf990cc69153b"],"articles":["life-friends-getting-married","life-friendship-after-graduation"]}},
    {"id":"life-school-hierarchy","digest":"ee10e8fd26c5a8eda4cef1eb855a918e","before":{"techniques":[],"theories":[],"articles":[]},"after":{"techniques":["master336-275","master336-278","master336-109"],"theories":["kb_455","kb_1006","theory-18ea7158e6d5fb7634b6f17dfe9fd7c3"],"articles":["8d68ea00-3cc0-4172-85e5-2e68d17e3a8b","life-group-exclusion"]}},
    {"id":"life-the-life-not-chosen","digest":"e8efdaf1f4f2e79ee83a9083c3100ab5","before":{"techniques":[],"theories":[],"articles":[]},"after":{"techniques":["master336-308","master336-310","master336-302"],"theories":["kb_586","kb_274","kb_554"],"articles":["788e744e-3659-4876-bcd3-b2d9bffbd92d","life-doubting-your-choice-of-partner","life-unfinished-life-regrets"]}},
    {"id":"life-third-year-at-work","digest":"2c3d4e08f498cdbdb794898d26371fb8","before":{"techniques":[],"theories":[],"articles":[]},"after":{"techniques":["master336-273","master336-274","master336-304"],"theories":["kb_130","kb_291"],"articles":["life-fear-of-an-unchanged-life"]}},
    {"id":"life-turning-thirty","digest":"e1192f30688a64d4897cb13cd7af3873","before":{"techniques":[],"theories":[],"articles":[]},"after":{"techniques":["master336-266","master336-264","master336-304"],"theories":["kb_909","theory-6e95fc913fd786223ef9348722a493b2","theory-9408b804d3b8582bb5eb2a99acf6bc89"],"articles":["8a718f9d-e1c0-4bd0-8e7d-fae669f935a6","life-feeling-behind"]}},
    {"id":"life-unfinished-life-regrets","digest":"f143b6d093f778865afca341ce4a50f9","before":{"techniques":[],"theories":[],"articles":[]},"after":{"techniques":["master336-310","master336-299","master336-307"],"theories":["kb_586","kb_554","kb_912"],"articles":["life-the-life-not-chosen","life-fear-of-an-unchanged-life","life-missing-out-on-youth"]}},
    {"id":"life-wanting-to-be-someone","digest":"f04e1b3b2953e286f0102dcd8dcd71d5","before":{"techniques":[],"theories":[],"articles":[]},"after":{"techniques":["master336-268","master336-250","master336-322"],"theories":["theory-ccb3e26718cc5dd5351eb36f7fd3f066","kb_266","theory-f90e79bc8efab7feb061ab4343d3b369"],"articles":["life-impostor-syndrome"]}}
  ],
  "relations": [
    {"sourceId":"kb_388","targetId":"theory-9d5effe6daaaef1fb2f84933f0a5e64c","type":"contains","rationale":"視線は表情や身振りと並ぶ非言語情報の一種。"},
    {"sourceId":"kb_388","targetId":"theory-cabfb9bb76a2ef9d77212d6632da9c94","type":"contains","rationale":"声量や声色などの非語彙的な情報を、非言語コミュニケーションの音声側面として扱う。"},
    {"sourceId":"theory-cabfb9bb76a2ef9d77212d6632da9c94","targetId":"theory-076f03a0007bf4df0c626d311a122fa2","type":"contains","rationale":"音声のリズムや抑揚を、声色・速度などを含む音声情報のうちの一部として読む。"},
    {"sourceId":"theory-0e18a383e0ac4b72886692c2f3f789a7","targetId":"theory-ca83cee56af752ff31bbfa2cd2a1975e","type":"complements","rationale":"どこを向くかと、身体をどのように開くかを別の手がかりとして読む。"},
    {"sourceId":"theory-5b80cd023898b3c9e10307af7e324ebf","targetId":"theory-91df43a9496269b621ee4f2590ce0c2a","type":"contrasts","rationale":"交流しやすい配置と、個人の活動や静けさを保つ配置を用途で使い分ける。"},
    {"sourceId":"theory-91df43a9496269b621ee4f2590ce0c2a","targetId":"theory-95301ad9cd0eb9637ccaf990cc69153b","type":"complements","rationale":"座席が交流を促すかと、動線でそもそも接触が起きるかの両方を見る。"},
    {"sourceId":"personal-space","targetId":"theory-3b58102ac920ea181f98ad66a5b5542e","type":"contrasts","rationale":"身体周辺でその場の距離を調整することと、席や物を領域として扱うことを区別する。"},
    {"sourceId":"kb_037","targetId":"theory-9d5effe6daaaef1fb2f84933f0a5e64c","type":"complements","rationale":"視線そのものの意味を、相手との距離と組み合わせて読む。"},
    {"sourceId":"kb_789","targetId":"theory-0560d09285c2a901cfa1c22ffa659158","type":"applies","rationale":"互いに共有する知識を見積もり、説明の言葉と詳しさを調整する。"},
    {"sourceId":"kb_789","targetId":"theory-0f39c326393d8409ea90c2ec7c44ccbe","type":"applies","rationale":"共有できなかった意味を質問・言い換えで確かめ、会話の共通基盤を作り直す。"},
    {"sourceId":"theory-0560d09285c2a901cfa1c22ffa659158","targetId":"theory-ca40b0d5cd7f7786177d003f110a1853","type":"complements","rationale":"聞き手への調整という目的と、言語や変種を切り替える具体的行動を区別する。"},
    {"sourceId":"kb_413","targetId":"theory-bd8162ca181656c51f3fc3f6b9575e25","type":"contains","rationale":"発話の連なりのうち、質問と応答など特定の前後関係を持つ構造。"},
    {"sourceId":"kb_464","targetId":"theory-9d5effe6daaaef1fb2f84933f0a5e64c","type":"complements","rationale":"話す順番の合図と、非言語の注意を示す視線が重なる場面を読む。"},
    {"sourceId":"kb_412","targetId":"theory-5d38ee02af435fd1eb77fab56aee1743","type":"applies","rationale":"確かめながら聞く方法の一つとして、相手の語句を言い換えて確認する。"},
    {"sourceId":"kb_412","targetId":"theory-76a6b0d32448eb718b96396c7a32f2ca","type":"contrasts","rationale":"理解のために相手の話を確かめる聞き方と、主題を自分へ繰り返し引き戻す応答を区別する。"},
    {"sourceId":"kb_411","targetId":"theory-fbbe6bfafdad6c1f2911b571eb29f38f","type":"complements","rationale":"相手の気持ちを聞き取る過程と、その気持ちを本人の経験として認める応答を合わせて考える。"},
    {"sourceId":"kb_410","targetId":"theory-6917525f137fdbd88ddb8e25fac8d477","type":"complements","rationale":"気持ちの共有が助けになるか、同じ苦痛を反復してしまうかを、求める支援から見直す。"},
    {"sourceId":"kb_009","targetId":"theory-0e056e2db30de806ddc435864bcca8a9","type":"complements","rationale":"関係の範囲と深さが進む説明に、誰にどこまで話すかを自分で選ぶ視点を加える。"},
    {"sourceId":"kb_447","targetId":"theory-0e056e2db30de806ddc435864bcca8a9","type":"applies","rationale":"情報を誰と何の目的で分かち合うかを、話す内容を選ぶ具体的な判断に移す。"},
    {"sourceId":"kb_480","targetId":"theory-7566302718c8cf692be8f766cbbaf23e","type":"contains","rationale":"感情労働のうち、内心を変えず表情や語調を整える方法。"},
    {"sourceId":"kb_480","targetId":"theory-624c8ea816ed2d608f2c68bc5d5f8a83","type":"contains","rationale":"感情労働のうち、外の表現だけでなく内側の受け取り方も調整する方法。"},
    {"sourceId":"theory-624c8ea816ed2d608f2c68bc5d5f8a83","targetId":"theory-7566302718c8cf692be8f766cbbaf23e","type":"contrasts","rationale":"外側の表現を変えることと、内側の感じ方を変えようとすることを対照する。"},
    {"sourceId":"kb_480","targetId":"theory-12d0f1b0a943e4a5eff9f540b765bc87","type":"complements","rationale":"周囲から期待される感情表現の規範と、それに合わせるために担う労力を区別する。"},
    {"sourceId":"theory-02b49a02265e71a6b0624f574b496b07","targetId":"theory-55ed9f6337b8f1e8ff1a6a970fee0c68","type":"complements","rationale":"評価されにくい作業と、必要な段取りを常に覚えて管理する認知上の負担の重なりを考える。"},
    {"sourceId":"theory-37939346519d17b13cedb672168dad92","targetId":"theory-7e2691ff1cb54dd86a446e4268165d83","type":"complements","rationale":"相手の要求に合わせすぎることと、関係維持のために不満や希望を言えないことの重なりを考える。"},
    {"sourceId":"kb_092","targetId":"theory-cb9bddfebf6280799a975bfdeb1b2088","type":"complements","rationale":"引き受ける責任の線を引くことと、相手とつながったまま自分の感情・判断を区別することを組み合わせる。"},
    {"sourceId":"kb_081","targetId":"theory-e38bdd1a89819f99b01ad05b8eb20055","type":"complements","rationale":"つながりがもたらす資源に対し、知人同士が結びついた構造から信頼と情報の入り方を読む。"},
    {"sourceId":"kb_082","targetId":"theory-e38bdd1a89819f99b01ad05b8eb20055","type":"contrasts","rationale":"外部の新しい情報が入りやすいゆるいつながりと、内側に規範が行き渡りやすい構造を比較する。"},
    {"sourceId":"theory-278edfe845dfcc2fe053bed9b28f1c05","targetId":"theory-95301ad9cd0eb9637ccaf990cc69153b","type":"complements","rationale":"関係を選ぶ機会の多さと、日常の動線で人と出会う機会の違いを扱う。"},
    {"sourceId":"kb_266","targetId":"kb_566","type":"explains","rationale":"他人と比べる過程のうち、不足や不公平感が生まれる場合を相対的剥奪で読む。"},
    {"sourceId":"kb_909","targetId":"theory-6e95fc913fd786223ef9348722a493b2","type":"contrasts","rationale":"社会が期待する人生の時期と、自分が区切りとして感じる時点を区別する。"},
    {"sourceId":"theory-6e95fc913fd786223ef9348722a493b2","targetId":"theory-9408b804d3b8582bb5eb2a99acf6bc89","type":"explains","rationale":"時間の区切りが過去と今を分け、行動を始めやすくするきっかけとなる。"},
    {"sourceId":"kb_520","targetId":"theory-f90e79bc8efab7feb061ab4343d3b369","type":"complements","rationale":"自分で選んで動けることの重要性と、何を大事に選ぶかを整理する方法を結ぶ。"},
    {"sourceId":"kb_939","targetId":"theory-fd83d26d3e3752d62c7ed1ba8348c41c","type":"contrasts","rationale":"要求が多すぎる場合と、要求同士が矛盾する場合や責任が曖昧な場合を見分ける。"},
    {"sourceId":"theory-729e64feb32fa64c5be16d2c24a7d9ff","targetId":"theory-81ee2cea35bc5bb5ecec349c6bdd70ea","type":"contrasts","rationale":"昇進機会を得にくい障壁と、起用されたときに失敗の危険が偏る現象を区別する。"},
    {"sourceId":"kb_064","targetId":"theory-feb49613f7b3a05c6e996bc831249b84","type":"complements","rationale":"集団で異論が弱まりやすい状況に、案の弱点を検討する役割を対応させる。"},
    {"sourceId":"kb_045","targetId":"theory-ac93db18cbf693a13354a6ccd92e2595","type":"complements","rationale":"人柄へ原因を帰属しやすい場面で、不注意や状況も候補に入れて検討する。"},
    {"sourceId":"theory-5cf64ff824211e3b98f2081e79ad9f4a","targetId":"theory-974c399c929b363a86b43da3272109e2","type":"contains","rationale":"別件を持ち出して答えを避ける論法を、論点を逸らす方法の一つとして読む。"},
    {"sourceId":"theory-59258d65899bbacbde5167cc3c684263","targetId":"theory-ca4ceb3637b4a3715326ac46b83c9c81","type":"contrasts","rationale":"似た意見の相互強化と、情報の選別による接触範囲の偏りを区別する。"},
    {"sourceId":"theory-886d1a5fd8caaca0eb3ceb2a2bac32d9","targetId":"theory-9b9fafb5311130c73ed914b1eb3c3232","type":"contrasts","rationale":"意図的に罰する無視と、意図を前提としない対話の遮断を区別する。"},
    {"sourceId":"theory-76af50a9fe07c1e085374ad6fa1bf657","targetId":"theory-8cf8ec7d421bcb1e6801cd4603a8cc44","type":"complements","rationale":"集団単位の責任集中と、その場で責任を他人へ押しつける行動を分けて考える。"},
    {"sourceId":"kb_540","targetId":"theory-5b27d04408146e4363663fd25222eeb4","type":"complements","rationale":"繰り返し苦痛に触れることによる消耗と、支える側が離れて休む必要性を結ぶ。"},
    {"sourceId":"theory-3aa8e65423435f26f4154423c2902a45","targetId":"theory-a92999ad3cb2f8a8c6cbd3705310756a","type":"complements","rationale":"切り替えコストを理解したうえで、一つの作業に時間の枠を割り当てる方法を検討する。"},
    {"sourceId":"kb_092","targetId":"kb_480","type":"complements","rationale":"他者の気分を整える際の負担と、自分が引き受ける範囲を分けて考える。"},
    {"sourceId":"kb_266","targetId":"kb_727","type":"complements","rationale":"実績があるのに評価を受け取りにくい問題を、他人の見える成果と自分の見えない不安を比べる場面から読む。"},
    {"sourceId":"kb_287","targetId":"kb_290","type":"complements","rationale":"偶然を機会につなげる姿勢と、そのための探索にどれだけ時間を割くかを組み合わせる。"},
    {"sourceId":"kb_403","targetId":"kb_410","type":"complements","rationale":"気持ちを尊重して聴く姿勢から、共感・情報・具体的な助けのどれが求められているかを確かめる。"},
    {"sourceId":"kb_789","targetId":"kb_406","type":"applies","rationale":"共通理解を作るため、相手が訂正できるかたちでこちらの解釈を返す。"},
    {"sourceId":"kb_413","targetId":"kb_464","type":"complements","rationale":"話し手が交代する合図と、発話の内容が次の発話をどう呼ぶかを分けて見る。"},
    {"sourceId":"kb_045","targetId":"kb_1006","type":"contrasts","rationale":"与えられた役割によって行動が変わる説明と、事情を抜きにして性格へ帰属しやすい偏りを対照する。"},
    {"sourceId":"kb_586","targetId":"kb_554","type":"applies","rationale":"起きなかった可能性を想像する働きを、将来どちらの選択を後悔しそうかの検討に活かす。"},
    {"sourceId":"kb_081","targetId":"kb_564","type":"complements","rationale":"人とのつながりから得られる資源のうち、困った場面で受ける感情的・情報的・実際的な支えを具体化する。"},
    {"sourceId":"kb_092","targetId":"kb_447","type":"complements","rationale":"自他の責任を分ける境界と、誰が情報を受け取り、どこまで他の相手に伝えられるかという境界を区別する。"},
    {"sourceId":"kb_241","targetId":"kb_262","type":"complements","rationale":"回復の経過は人で異なることを踏まえ、挫折を一時的で限られた出来事と捉え直す選択肢を読む。"}
  ],
  "targets": {
    "theories": {
      "kb_258": "83269180870925dec7b8c3c690bb1a8d",
      "kb_402": "885b6f8eb11f933266090c92f313bea5",
      "kb_1006": "57bc222b7ad2e5c67397ba65d423016e",
      "kb_290": "01be83f6d2c14bd0c829ce0357b3bd47",
      "kb_520": "f19c569d269afce8eb7dd67a554778d6",
      "kb_909": "0fa9abc6fe3617dc96c93d0df24db488",
      "kb_266": "1deeec155133ef5a941b3ec43f4c218c",
      "kb_910": "83ef4ecd5f46f9c32e83efc6aea59501",
      "theory-6e95fc913fd786223ef9348722a493b2": "5d3277d9015f4eb904a5f12f82fee983",
      "kb_241": "a506a98d3a4d52315beb77445383d022",
      "theory-a3cca8fa110d973172c35f9869830cfe": "c1e62c8d5360ba82aaa9ca3574b9b939",
      "kb_246": "fbd4cf91bb5d0cc1a54cb143e658172f",
      "kb_262": "cc3f44e04958351ec13afb0ec4e2bda6",
      "kb_478": "9a044bae7320f722687de71cc2304c5d",
      "kb_736": "1322fd1392119532f0cd4a147fb39abe",
      "kb_568": "a0bad8b558d743b930e19bb5f32fb5a5",
      "kb_045": "03862068cec989d410947acc93e3cd9f",
      "kb_287": "e0b3dc3c040535a5d2fc7d37314f6ab5",
      "kb_082": "4a72a5d16f732d334e69365a620f58d7",
      "kb_574": "7cd0055ee53fafcf5f9e3c4704192abf",
      "kb_268": "5d9b6ccb080c043ce77df86396a09365",
      "kb_227": "c41d362529f40f2e258f94f2558f5e33",
      "kb_996": "12ea832d0afb3fcc2bd65257cde00e63",
      "kb_480": "bcaa0f3792a5d96a4939b435aeba3db2",
      "theory-55ed9f6337b8f1e8ff1a6a970fee0c68": "19e920bb62d63c4d3edc95c40f19a008",
      "theory-7e2691ff1cb54dd86a446e4268165d83": "a24c970a50dc27f501700d5da97c9e3d",
      "theory-6917525f137fdbd88ddb8e25fac8d477": "cb04ef6b751e7021a6c9401ea16a60b5",
      "kb_410": "bdc7aa45f04ed6e31b0cd9e511a3cfd0",
      "kb_564": "22a3767c998fb4e98ea72a48d671d417",
      "kb_586": "6526e666a70db60da62b1dec8b27221f",
      "kb_234": "a2a77a9f797faa585550477b7c587df7",
      "theory-f90e79bc8efab7feb061ab4343d3b369": "966af2f5a4b709fb76b984dda2153b6c",
      "kb_566": "a111167ad495d037fb61d77b51a58d58",
      "kb_939": "9b03d2b03e903766b3522ff0cd98a427",
      "theory-fd83d26d3e3752d62c7ed1ba8348c41c": "13950bd6d8a5e02bdd8bb72d4d1ad9fc",
      "theory-95301ad9cd0eb9637ccaf990cc69153b": "a998b025001c9c321ed1372fa90035be",
      "kb_058": "a807b1c44acadc8d52f9aabc2d30f2c4",
      "theory-278edfe845dfcc2fe053bed9b28f1c05": "9ffca87abc51ec5dba8ca86725b02798",
      "kb_540": "fde0340e416326faf1894e089771bd20",
      "kb_727": "6e2f8249974aca9a496bd991a6983509",
      "theory-0e056e2db30de806ddc435864bcca8a9": "b8e1b05bd9e6d3395ddfd8da77aa4413",
      "theory-edec7f8eee8c460a18fa369b9e1a0e87": "fae764d53972c4c4ffaaeb9782f33449",
      "theory-02b49a02265e71a6b0624f574b496b07": "5749aa4ef7a8a3517d814bd5038d55d2",
      "kb_455": "00d21a8355efd1103d1076120a8b76ad",
      "theory-18ea7158e6d5fb7634b6f17dfe9fd7c3": "425679f01d283315021a81f29c3c193a",
      "kb_274": "88aa92b5215d2c59018eb5c0dc6a3289",
      "kb_554": "6643d77edc43588bd57ad1ac2b722c77",
      "kb_130": "dabafa82980d9b1a6c6cfd8e98b38733",
      "kb_291": "1628d0aa331d51414be99c7cdf77b773",
      "theory-9408b804d3b8582bb5eb2a99acf6bc89": "7689e818d342aff9670096f1f2d9b5d7",
      "kb_912": "9d46d83155aa3eb3424b8653b77be878",
      "theory-ccb3e26718cc5dd5351eb36f7fd3f066": "cd132d160239303ebfbbe86c04b704a9",
      "theory-0e18a383e0ac4b72886692c2f3f789a7": "2e89a5fbf61aabbf67fa2e327573d163",
      "theory-ca83cee56af752ff31bbfa2cd2a1975e": "ae992cc5b0007e4b1ede83d5675ea74e",
      "kb_388": "17dbc803b3fe0216ddd505bdeb20d5e4",
      "kb_399": "8e51891d77464524c1b5ae44911b2c03",
      "theory-91df43a9496269b621ee4f2590ce0c2a": "378c6dd6aabbfc07cf6abaf641540e7c",
      "kb_1007": "fc671cb2ba19cee6b088aa03de07203f",
      "theory-9d5effe6daaaef1fb2f84933f0a5e64c": "177d61d0f7404a333ff3433ac5de614e",
      "kb_037": "af68eb53a38fef834f05ee04228970e4",
      "kb_464": "4ecfc8848e86caf04ed5b7b7c9191296",
      "kb_411": "a9511d654f33f2c97a364ebe212e7bc5",
      "kb_023": "1d6baca303fdd8b415547ac9aef78ddd",
      "theory-12d0f1b0a943e4a5eff9f540b765bc87": "87dbe1ca8cb606ffe926afbfb5079105",
      "theory-cabfb9bb76a2ef9d77212d6632da9c94": "fb498282ee6dd372513fa7ca6909530f",
      "kb_001": "989f4f1ac7cd6206e2b0ba7fb3d7058b",
      "kb_390": "20081028db0559a78c83319d92d3a32c",
      "kb_015": "5739a27c875d2bf6cc2dd62890329616",
      "theory-076f03a0007bf4df0c626d311a122fa2": "f58026d0c358e13234e0a4e8b5c2a3b6",
      "kb_416": "b001d7e6b74189ef121ccd84adf4a984",
      "personal-space": "ead0c73a3a0cd44791d9988cb2f331e3",
      "kb_434": "939cea272a455d581afb5896fbdcad61",
      "kb_789": "c1d08a9798e2fbb517de7823538ecd23",
      "theory-0560d09285c2a901cfa1c22ffa659158": "577df90cfe356403fabe73622f1f1b44",
      "kb_458": "3e2dbe2d05c813c127ac076b56fa6642",
      "kb_009": "de158b7661dd47231a5c9f69ec76130f",
      "kb_008": "fd5bd4ceef333b2e2c724f6777805100",
      "kb_406": "02c44613a53cf12d8de34f6833175cfe",
      "kb_412": "6565cbfc717677e2073993f711d62b81",
      "theory-5d38ee02af435fd1eb77fab56aee1743": "0a1d00f20e5fff6b623a213a1a646a1e",
      "kb_407": "331b2bc213bd742c68327da44f5bd473",
      "theory-fbbe6bfafdad6c1f2911b571eb29f38f": "4daa0f866fc540147cc34c9bad9b931a",
      "theory-0f39c326393d8409ea90c2ec7c44ccbe": "861ca667e1d1d79ff030f6d289ecbdad",
      "kb_928": "b730673e29df888d9792bdb642415163",
      "kb_404": "19d67957d050e0506a0d16e640098760",
      "kb_405": "f1895b68d4f2f4689ec994a3570e81f6",
      "theory-76a6b0d32448eb718b96396c7a32f2ca": "33b0f75a86fda93a2dd0e6da5ee933a2",
      "kb_1121": "bb8c85688623d457aacd37ad4b68b905",
      "kb_092": "019ac0528b5b23130e56d33cece4a429",
      "kb_081": "47991a3eacce44f77c2c9db09fc8b452",
      "kb_351": "f499a11aebf21930014ce055e95158a4",
      "kb_031": "8380809c881823fe6d145985f4138dd6",
      "kb_030": "86f97a15231165ee3188da0bec36f836",
      "kb_499": "46d228186f6b8d2245e3487e70301ad8",
      "kb_039": "2531b1fbc7faa901ea123a2053488707",
      "kb_040": "a1e25f7a708035b4feda5771f4dc1ba9",
      "theory-37939346519d17b13cedb672168dad92": "6be777e16951b8a54d28bbdfaa238a89",
      "kb_428": "7a38c7af751bbac677c34d277e4a5235",
      "kb_053": "99383f5e7c7ee11c139c85cceffddc7f",
      "theory-ca3dc70fa3e87b703cebedabe77fec06": "a435d07e8da8cd1ba877c47e251c5ca6",
      "theory-8bc430c4-f80e-4e74-bb04-aca4a0d9c8bf": "719aace2baf5f63b7fdea6fa50c9a9f3",
      "kb_038": "b8cd956b27b5178ac80b6653cfd7f495",
      "kb_487": "3dbd64bcc31fea61676ee23b7c19eee6",
      "kb_073": "e9b70c99fbd29eda9adc35c2b642c997",
      "theory-a92999ad3cb2f8a8c6cbd3705310756a": "402adb5a82b3e0e11a5b74c0cc607290",
      "kb_493": "34f9c6fee41bf8d4590b6f76915e74fa",
      "kb_745": "517a698c5f4d4235c6aa7e634f07a46d",
      "kb_559": "22006bdb395845138104f667ced5189a",
      "kb_606": "12dfaf1ec2ad5088e747b39ed944c6d8",
      "kb_257": "d345dfb71cec7b096b5881d3a9aed8be",
      "theory-7566302718c8cf692be8f766cbbaf23e": "b3441c1c19c4ad0798f62fabdbd92d99",
      "kb_403": "6f2ac06ca7b7103163f09fe8e4dfbd47",
      "kb_433": "3b8f1cab5a701d9aff48c95d7e7d10b1",
      "kb_833": "6bb0ac3035b242a4549f6a40dce96e30",
      "kb_1119": "090d1dea8cc1e3bec145e7fe6b5fdf7b",
      "kb_552": "08bfa83dc52752d003c853b12b6fbd8d",
      "kb_519": "4b60e28d529a0cb5373c0337fec0bb6b",
      "theory-5cf64ff824211e3b98f2081e79ad9f4a": "ebf1ccb5f784f6670b9f6c80dfb55d63",
      "kb_1051": "c6e24bf9be8a347aae6f5a0c6dda62c3",
      "kb_935": "396d5bd960e09d7b8c23ad2ded674d1b",
      "kb_986": "bb1bea307b93c2e23ca698a20f45e29e",
      "kb_1140": "6de6005c5f1116c501d13673670790cb",
      "theory-ac93db18cbf693a13354a6ccd92e2595": "7c3555591edada520f6dbb034a7a0368",
      "kb_044": "68dbe7e634a257a9b5803f042bc5c506",
      "kb_596": "897bcb0a8f4cf51ce0847225c1542cdc",
      "kb_447": "8cf31a50302b59c22e80f4678201fdaa",
      "kb_111": "ab243eba2f9197971cf557a3bb18f343",
      "theory-5b80cd023898b3c9e10307af7e324ebf": "d3f4886c4a17c784932805057beb242c",
      "theory-3b58102ac920ea181f98ad66a5b5542e": "670e570e2aced6bfe1084dcdfaa62c03",
      "theory-ca40b0d5cd7f7786177d003f110a1853": "38493f86f04a12fe9eba071ec245973c",
      "kb_413": "4601fadcfcb4a2c2cf84f97c16e7c9b5",
      "theory-bd8162ca181656c51f3fc3f6b9575e25": "c50705e3472fe0cfd8e7fc5814048b3b",
      "theory-624c8ea816ed2d608f2c68bc5d5f8a83": "ecb4f25d2a84b5934d34921d8858924d",
      "theory-cb9bddfebf6280799a975bfdeb1b2088": "83fc1fbbba848df4072389c4cdeabd48",
      "theory-e38bdd1a89819f99b01ad05b8eb20055": "2a22e73212c975fb30572c6e5ec045f9",
      "theory-729e64feb32fa64c5be16d2c24a7d9ff": "af2a58e17fb38e3b5fdc55d4f7c8ae14",
      "theory-81ee2cea35bc5bb5ecec349c6bdd70ea": "3c14309f5cbf8ee2c3c0adcf20225bf6",
      "kb_064": "5dbe48d2e5bb14ae4489ac370744a58b",
      "theory-feb49613f7b3a05c6e996bc831249b84": "5271d7638a4a7ad41f004812e9b18c65",
      "theory-974c399c929b363a86b43da3272109e2": "5524aaf8b9ad44b7180ff38594cc4ef0",
      "theory-59258d65899bbacbde5167cc3c684263": "7412088e1c666944d1400d3289c6b012",
      "theory-ca4ceb3637b4a3715326ac46b83c9c81": "55b6f99755d142eaf8093b480b03fc02",
      "theory-886d1a5fd8caaca0eb3ceb2a2bac32d9": "9f9ce037394491eb0fcab98b28d3417a",
      "theory-9b9fafb5311130c73ed914b1eb3c3232": "070cba365c7110b998676869c41041b1",
      "theory-76af50a9fe07c1e085374ad6fa1bf657": "7506c8f975313d10b255d14dbdb68e8d",
      "theory-8cf8ec7d421bcb1e6801cd4603a8cc44": "8043d23482c844b7862288a74959fdbf",
      "theory-5b27d04408146e4363663fd25222eeb4": "61e33b46b0ec37a6aaf6a2ac7017b4ca",
      "theory-3aa8e65423435f26f4154423c2902a45": "2a9acb3d164b11d1f8532ea8fe64be25"
    },
    "featureTechniques": {
      "master336-109": "1b543e8a4fec30be13e1a95cfbcc89f4",
      "master336-028": "a513b109139f564d25b521f9d6728cd6",
      "master336-275": "2398cee1deca0fced18edb468ff4be26",
      "master336-285": "4d631003968f29c28df241ed60243e23",
      "master336-329": "9357338419d586b17c3a645e040d26ec",
      "master336-266": "c01d2687f022c6463b7fefede2d88269",
      "master336-264": "80270b4d564f802d73f02f3ce65ba66c",
      "master336-326": "5ea09be6ad83caebc82ad3d5309d8eb9",
      "master336-331": "4a9790e444e158c1057fd5723a255904",
      "master336-312": "7d7563d04bfc6aed731e0db1d8c86deb",
      "master336-315": "77332200f05d29f8e99a3bc5050ffe8f",
      "master336-319": "bac4342b1991367ab5b9c68588e8b755",
      "master336-320": "c2ff046b74f9e67f5092f56dde38a20c",
      "technique-conversation-stay-present": "ee806021b19babaaad4c96769d64c31f",
      "master336-281": "b1c8853accdf423bf44872570732e11d",
      "master336-286": "d5e4b35f0aef4de442715357574f642f",
      "master336-276": "c388b472de6ddf943383e46c500b2f22",
      "master336-322": "d520f6f81be57bda4f3d385956fdefc9",
      "master336-327": "e0b99670a9d8fede94509138e794895c",
      "master336-328": "dfba4d619f51abb1e5c7939999a22474",
      "master336-179": "a464ed152edd421b1bfb3eb1faa0af8a",
      "master336-279": "a2e80ca30c747c4deae15ebe5d84aaf4",
      "technique-listening-understand-without-agreeing": "fc209ee4f3196c35d758f8ebe8356e71",
      "master336-250": "57097e013357808812fcbee70bc9a62b",
      "master336-252": "4472afd3bd5d00e534a0f473fbe09b6f",
      "master336-259": "f1c8c22379f010185e333a41ce26d736",
      "master336-263": "b8ebce555f33e352ef20a7144a88ea79",
      "master336-006": "bef97c371bc8630ce4c9d8a16c67c5c0",
      "master336-353": "a9939a453f3a22f9e3a412c8f8dd35bf",
      "master336-103": "9d4bbadab8b9cc7efb28f888320650bc",
      "master336-128": "f7580669d4df78f17d71f82f1cb3a934",
      "master336-277": "d5539ba090c8c56499533d08e7a31525",
      "technique-listening-purpose": "a8dc1b07267c51c1c4fcceaadfde2db4",
      "master336-262": "f313bcad2272e3c5931d26262d737970",
      "master336-308": "62bebd795f9cabb73c0021ef22f221e9",
      "master336-300": "af23a9f5981d032b43ab5dabe0b17882",
      "master336-280": "56e02c31cbc3d2865c72ad4faa04f6c7",
      "master336-325": "816711e6732b1353f136e91841be1582",
      "master336-268": "9277d81659cc7109248a0f2a4251f3b4",
      "master336-108": "bf4c2b1ec83f85d23471917591173c21",
      "master336-122": "2ad7e568f1880164458d3eb18362d0ef",
      "master336-024": "d578b9fbd770cd694bbfc06c6724d2aa",
      "master336-260": "1d2e6c45c379b6f6a1c29d00b8ccdfcb",
      "master336-278": "0226c6b178a59338c9169f5a5e5207c4",
      "master336-136": "b3d3a64f57ead68ba4a798a05379bd84",
      "master336-113": "28443e3e7b08910948bd6566900e883f",
      "master336-311": "d7b83a6352cf6d428196a370f1be052b",
      "master336-049": "2ea844e013021b51f637b5562bb4b5e4",
      "technique-conversation-deepen-disclosure": "3b6a5b77cafb26df9ca394016d2aa05b",
      "master336-154": "b121e227c049d212891b779de465034f",
      "master336-129": "069895e01e31f8f0d739b94f3e26edca",
      "master336-105": "0144f118165959e9578dc6e5413ca77c",
      "master336-310": "af28b2fc8d92600de6f2299c7a164a65",
      "master336-302": "e744d7c6750d1b21202c23721b128a12",
      "master336-273": "fe55b7228cc3222ddd310c403f1eb177",
      "master336-274": "8d210fefc1f74eb9a511b1516b7ff5e5",
      "master336-304": "bbf05b48633b5baf6c40655c1e49d128",
      "master336-299": "f2db46c5cad264806325f0d725264878",
      "master336-307": "f478144f408108eb6a80162322e70c3a"
    }
  }
}
$catalog$::jsonb;
  phase constant text := 'related-knowledge-20261204';
  item jsonb;
  technique_row public.techniques%rowtype;
  feature_row public.feature_articles%rowtype;
  relation_row public.theory_relations%rowtype;
  source_id text;
  target_id text;
  current_links jsonb;
  next_links jsonb;
begin
  if exists (
    select 1 from jsonb_each_text(changes#>'{targets,theories}') expected
    left join public.theories t on t.id = expected.key
    where t.status is distinct from 'published'
      or md5(jsonb_build_array(t.title,t.summary)::text) is distinct from expected.value
  ) or exists (
    select 1 from jsonb_each_text(changes#>'{targets,featureTechniques}') expected
    left join public.techniques t on t.id = expected.key
    where t.status is distinct from 'published'
      or md5(jsonb_build_array(t.title,t.essence,t.explanation)::text) is distinct from expected.value
  ) then
    raise exception 'A reviewed link target changed or is no longer published';
  end if;

  for item in select value from jsonb_array_elements(changes->'techniques') loop
    select * into technique_row from public.techniques where id = item->>'id';
    if technique_row.status is distinct from 'published'
       or md5(jsonb_build_array(technique_row.title,technique_row.essence,technique_row.explanation)::text)
          is distinct from item->>'digest' then
      raise exception 'Reviewed technique changed: %', item->>'id';
    end if;
    current_links := jsonb_build_object('theories',technique_row.theory_ids,'primary',technique_row.primary_theory_ids);
    next_links := item->'after';
    if current_links = next_links then continue; end if;
    if current_links is distinct from item->'before' then
      raise exception 'Technique links changed since review: %', technique_row.id;
    end if;

    insert into private.theory_reform_backups(phase,source_table,source_id,snapshot)
    values (phase,'techniques',technique_row.id,current_links) on conflict do nothing;
    update public.techniques set theory_ids=next_links->'theories',primary_theory_ids=next_links->'primary',updated_at=now()
      where id=technique_row.id;
  end loop;

  for item in select value from jsonb_array_elements(changes->'features') loop
    select * into feature_row from public.feature_articles where id = item->>'id';
    if feature_row.status is distinct from 'published'
       or not (feature_row.show_in_list or (feature_row.series_id='generational-concerns' and feature_row.show_in_series))
       or md5(jsonb_build_array(feature_row.title,feature_row.lead,feature_row.body)::text)
          is distinct from item->>'digest' then
      raise exception 'Reviewed feature changed or is no longer discoverable: %', item->>'id';
    end if;
    current_links := jsonb_build_object('techniques',feature_row.related_technique_ids,
      'theories',feature_row.related_theory_ids,'articles',feature_row.related_feature_ids);
    next_links := item->'after';
    if current_links = next_links then continue; end if;
    if current_links is distinct from item->'before' then
      raise exception 'Feature links changed since review: %', feature_row.id;
    end if;

    insert into private.theory_reform_backups(phase,source_table,source_id,snapshot)
    values (phase,'feature_articles',feature_row.id,current_links) on conflict do nothing;
    update public.feature_articles set related_technique_ids=next_links->'techniques',
      related_theory_ids=next_links->'theories',related_feature_ids=next_links->'articles',updated_at=now()
      where id=feature_row.id;
  end loop;

  for item in select value from jsonb_array_elements(changes->'relations') loop
    source_id := item->>'sourceId';
    target_id := item->>'targetId';
    select * into relation_row from public.theory_relations r
      where least(r.source_id,r.target_id)=least(item->>'sourceId',item->>'targetId')
        and greatest(r.source_id,r.target_id)=greatest(item->>'sourceId',item->>'targetId');
    if found then
      if (relation_row.source_id,relation_row.target_id,relation_row.relation_type,relation_row.review_status,relation_row.rationale)
         is not distinct from (source_id,target_id,item->>'type','confirmed'::text,item->>'rationale') then
        continue;
      end if;
      raise exception 'Theory pair already exists with a different review: % / %', source_id,target_id;
    end if;

    insert into public.theory_relations(source_id,target_id,relation_type,review_status,rationale,priority)
    values (source_id,target_id,item->>'type','confirmed',item->>'rationale',40);
  end loop;
end $review$;

commit;
