#!/bin/bash
# chép (clone APFS) cây mã đang sống của render để chụp ảnh không gãy khi họ đang sửa
C=/private/tmp/city/skyline/nha/chung; S=/private/tmp/city/render/wt; D=$C/wt-anh; rm -rf $D; mkdir $D; for x in games packages apps tsconfig.base.json package.json vite.config.ts pnpm-workspace.yaml; do cp -Rc $S/$x $D/; done; ln -s $(cd $S/node_modules && pwd -P) $D/node_modules
