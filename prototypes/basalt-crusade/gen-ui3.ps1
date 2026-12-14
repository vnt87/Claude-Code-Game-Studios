$ErrorActionPreference = 'Continue'
$log = 'D:\Git\game-basalt-test\prototypes\basalt-crusade\gen-ui3b.log'
Set-Content -Path $log -Value 'gen-ui3b start'

$prompt = @"
Use your image generation tool to generate TWELVE game icon and bar textures.
Style: painted 3D-rendered Warhammer-40k icons, burnished gold and steel with
engraved detail and slight glow. Each image: ONE object centred on a plain
flat white background with even margins. No text, no watermark, no logos.

1. ic_anvil.png - heavy blacksmith anvil with gold trim and sparks.
2. ic_swords.png - two crossed swords, gold hilts, steel blades.
3. ic_gear.png - ornate brass gear cog with rune teeth.
4. ic_helm.png - space-marine style helm, blue and gold, front view.
5. ic_book.png - open tome with a gold eagle bookmark, glowing pages.
6. ic_sword.png - single upright sword, gold hilt (attack stat icon).
7. ic_shield.png - heraldic shield with gold rim (armour stat icon).
8. ic_target.png - crosshair target reticle, gold ring (range icon).
9. ic_wing.png - pair of outstretched gold wings (movement icon).
10. ui_bar_frame.png - wide horizontal bar FRAME only: hollow transparent
    centre, gold metal rails top and bottom, ornate skull end caps at both
    ends. Frame height uniform.
11. ui_fill_green.png - wide horizontal painted energy bar fill: glossy
    emerald gradient with a bright top sheen, rounded, tileable middle.
12. ui_fill_red.png - the same bar fill in crimson red.

Save all under D:\Git\game-basalt-test\prototypes\basalt-crusade\design\ui\
with those exact filenames. After generating, verify each file exists and
print the file list with sizes.
"@

$prompt | codex exec --approve-for-me -C D:\Git\game-basalt-test - 2>&1 | Out-File -Append -FilePath $log
Add-Content -Path $log -Value '=== gen-ui3b done'