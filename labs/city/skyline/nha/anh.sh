#!/bin/bash
# anh.sh [thời...]: chụp lại các tấm ảnh nộp, mỗi thời chừng 8 giây, một trình duyệt một lúc
cd __REPO__/games/city-nha; O=/private/tmp/city/skyline/nha/anh; T="nice -n 10 node tools/tam.mjs"
for e in ${*:-thuoc-dia hoi-nuoc dien hien-dai-ngay hien-dai-dem tuong-lai}; do case $e in
thuoc-dia) $T $O/$e.jpg "era=medieval&mood=day" --size 800x450 cam=170,60,120,0,4,0,45 home:3@10,5,1.75,3.4 shop:0@10,5,1.75,3 hall:0@16,8,1.75,4 workshop:1@10,5,1.75,3 home:20@10,5,1.75,3.4 mood:night cam=170,60,120,0,4,0,45 tavern:0@10,5,1.75,3 shop:5@10,5,1.75,3;;
hoi-nuoc) $T $O/$e.jpg "phase=1&mood=day" --size 800x450 cam=300,70,140,0,20,0,45 flats:4@13,6,1.75,4 home:4@11,5,1.75,3.4 flats/row:2@11,5,1.75,4 factory:1@20,10,1.75,5 cau mood:night cam=300,70,140,0,20,0,45 shop:3@11,5,1.75,3.4 eatery:2@11,5,1.75,3.4;;
dien) $T $O/$e.jpg "phase=2&mood=day" --size 800x450 cam=330,70,140,0,40,0,45 shop:9@11,5,1.75,3.4 flats/row:5@11,5,1.75,4 office/tower:0@55,30,3,28,60 worship:0@16,8,1.75,6 market:0@16,8,1.75,4 mood:night cam=330,70,140,0,40,0,45 eatery:5@11,5,1.75,3.4 flats:8@13,6,1.75,4;;
hien-dai-ngay) $T $O/$e.jpg "era=modern&mood=day" --size 800x450 cam=330,70,140,0,40,0,45 cam=-300,80,200,-60,10,40,45 shop:14@12,6,1.75,3.4 flats/row:3@10,5,1.75,4 fire:0@11,4,1.75,3 home:6@13,7,1.75,3.4 eatery:4@11,5,1.75,3.4 school:0@18,9,1.75,4 stadium/stadium:0@60,20,42,4,55;;
hien-dai-dem) $T $O/$e.jpg "era=modern&mood=night" --size 800x450 cam=330,70,140,0,40,0,45 cam=-300,80,200,-60,10,40,45 shop:14@12,6,1.75,3.4 flats/row:3@10,5,1.75,4 eatery:4@11,5,1.75,3.4 home:6@13,7,1.75,3.4;;
tuong-lai) $T $O/$e.jpg "era=future&mood=day" --size 800x450 cam=420,110,240,0,60,0,45 cam=-330,90,220,-40,20,20,45 flats:9@13,6,1.75,4 shop:2@11,5,1.75,3.4 depot:0@20,8,1.75,5 inn:1@16,8,1.75,5 mood:night cam=420,110,240,0,60,0,45 flats:14@13,6,1.75,4 shop:2@11,5,1.75,3.4;;
esac; done
