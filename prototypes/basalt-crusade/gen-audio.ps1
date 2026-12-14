$ErrorActionPreference = 'Continue'
$log = 'D:\Git\game-basalt-test\prototypes\basalt-crusade\gen-audio.log'
Set-Content -Path $log -Value 'audio gen start'

$prompt = @"
Use the ElevenLabs MCP server tools to generate a game audio set. Save every
file under D:\Git\game-basalt-test\prototypes\basalt-crusade\assets\audio\
with these exact filenames (mp3 is fine; if a tool returns a URL, download it;
if it returns bytes, write the file yourself with the shell).

Sound effects (use the text-to-sound tool, keep them short):
1. sfx_click.mp3 - crisp UI button click, clean game interface tick, 0.3s
2. sfx_step.mp3 - single heavy boot step on a metal hex plate, 0.3s
3. sfx_thud.mp3 - heavy armored landing thud, 0.5s
4. sfx_hit.mp3 - blade impacts armour, punchy hit, 0.4s
5. sfx_slash.mp3 - energy sword slash whoosh, 0.5s
6. sfx_plasma.mp3 - plasma gun zap shot, sci-fi laser, 0.5s
7. sfx_stomp.mp3 - mechanical spider walker stomp, metallic, 0.6s
8. sfx_heal.mp3 - gentle magical healing chime, warm, 0.8s
9. sfx_death.mp3 - armoured warrior falling, armour clatter groan, 0.8s
10. sfx_roar.mp3 - giant hive monster boss roar, 1.2s
11. sfx_win.mp3 - triumphant short victory sting, 1.5s
12. sfx_lose.mp3 - short sad defeat sting, 1.5s
13. sfx_ability.mp3 - power ability activation whoosh charge, 0.8s

Music beds (use a music composition tool if the server has one; if not,
skip these and say so):
14. music_menu.mp3 - calm dark sci-fi synth pads, slow and melancholic,
    loopable, 20-30s, no drums, no vocals
15. music_battle.mp3 - driving dark synth battle loop, pulsing bass, light
    drums, loopable, 30s, no vocals
16. music_boss.mp3 - heavier aggressive boss battle loop, low drone,
    loopable, 30s, no vocals

When finished, print the file list with sizes.
"@

$prompt | codex exec --approve-for-me -C D:\Git\game-basalt-test - 2>&1 | Out-File -Append -FilePath $log
Add-Content -Path $log -Value '=== audio gen done'