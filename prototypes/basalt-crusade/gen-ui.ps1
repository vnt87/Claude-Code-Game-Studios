$ErrorActionPreference = 'Continue'
$log = 'D:\Git\game-basalt-test\prototypes\basalt-crusade\gen-ui.log'
Set-Content -Path $log -Value 'gen-ui start'
$prompt = @"
Use your image generation tool to generate THREE UI design mockups for a
mobile hex-tactics game (540x960 portrait). The game is Warhammer-40k
flavoured: deep navy panels, burnished gold trim, green action buttons,
glowing accents. These mockups are the AUTHORITATIVE UI STYLE TARGET -
make them premium: layered bevelled frames, ornate gold corner studs,
embossed buttons with highlights and drop shadows, forked-tail banner
ribbons, gem-set medallion chips, framed bars with end caps, soft inner
glows and subtle textures. Keep text minimal and legible.

1. ui_mock_campaign.png - full campaign screen: ornate title plaque with
   winged-skull emblem, currency medallion chips top-left, a scrollable
   grid of mission cards (each card: banner art, gold name plate, star
   row, objective tag), bottom action bar with embossed buttons
   (FORGE / GAUNTLET / SETTINGS / CHARACTERS / HOW TO PLAY).
2. ui_mock_battle.png - full battle screen: top HUD (enemy-count medallion,
   mission ribbon, turn dial), hex battlefield with a boss health bar
   banner, bottom command panel (unit portrait chip, framed HP bar,
   stat icons, round ability button with cooldown ring), round gold
   END TURN button with laurel ring.
3. ui_mock_styles.png - component style sheet on dark background:
   panel frame variants, ribbon variants, button states (idle/pressed),
   chips, bars, star row, dividers, corner studs - labelled rows.

Save under D:\Git\game-basalt-test\prototypes\basalt-crusade\design\ with
those exact filenames. Verify each file exists and print sizes.
"@
$prompt | codex exec --approve-for-me -C D:\Git\game-basalt-test - 2>&1 | Out-File -Append -FilePath $log
Add-Content -Path $log -Value '=== gen-ui done'
