#!/bin/sh
# Makes the preview page: the real board with sample data in place of the bot.
cd "$(dirname "$0")" && python3 - <<'P'
b=open('src/Board.html').read();s=open('preview/sample.js').read()
assert '<!--SAMPLE-->' in b and '</script' not in s
open('preview/board.html','w').write(b.replace('<!--SAMPLE-->','<script>'+s+'</script>'))
P
