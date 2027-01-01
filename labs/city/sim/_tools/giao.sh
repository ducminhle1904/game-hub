#!/bin/zsh
# Chép my/ thành một thư mục giao đứng yên rồi khoá ghi. zsh _tools/giao.sh <tên>
cd "${0:A:h}/.."; D=$1; [ -e $D ] && { echo "$D đã có"; exit 1; }
cp -R my $D; rm -rf $D/node_modules; chmod -R a-w $D; node -e "import('$PWD/$D/check/seeds.ts').then(m=>console.log('$D', m.code()))"
