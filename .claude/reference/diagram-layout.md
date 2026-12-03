# Layout sơ đồ: chọn engine và sửa cho dễ nhìn

Tài liệu này trả lời một câu hỏi: làm sao để sơ đồ sinh ra đã dễ nhìn sẵn, thay vì phải kéo
thả sửa tay. Nó đứng độc lập, không thuộc skill nào, dùng được cho cả Mermaid, PlantUML, D2
và draw.io.

Phần đo đạc trong tài liệu này lấy từ một lần đo trên máy này, ngày 2026-09-16, dùng cùng một
luồng nghiệp vụ 15 bước vẽ lại bằng từng engine. Cách đo ghi ở cuối mục 2, chạy lại được.

---

## 1. Thước đo "dễ nhìn" là gì

Tỉ lệ khung không phải thước đo. Thứ quyết định sơ đồ có dễ nhìn hay không là **hệ số thu nhỏ
để nó lọt khung nhìn**, vì đó chính là hệ số mà chữ trong sơ đồ bị thu nhỏ theo.

Với khung nhìn rộng 1600 cao 900:

```
hệ số vừa khung = min(1600 / chiều_rộng, 900 / chiều_cao), tối đa 1.0
```

| Hệ số | Nghĩa |
|---|---|
| từ 0.75 trở lên | nhìn một phát ăn ngay, chữ còn đọc được |
| 0.5 đến 0.75 | phải zoom hoặc cuộn, đọc được nhưng mệt |
| dưới 0.5 | không đọc nổi ở mức vừa khung |

Có một kiểu hỏng thứ hai mà hệ số này không bắt được: sơ đồ vừa bề ngang nhưng cao 1800, lọt
cột tài liệu ở hệ số 1.0 mà vẫn bắt người đọc cuộn mãi. Nên xét kèm chiều cao tuyệt đối: quá
1200 là bắt đầu phải cuộn.

---

## 2. Cùng một luồng, đo hết mọi cách dàn

Luồng dùng để đo: duyệt hoàn tiền, 15 bước, 4 điểm rẽ nhánh, 1 vòng lặp bổ sung chứng từ,
4 vai trò tham gia.

| Engine | Kích thước | cao/rộng | Hệ số vừa khung | Kết luận |
|---|---|---|---|---|
| Mermaid TB, dàn mặc định | 491 x 1809 | 3.68 | 49.8% | không đọc nổi |
| Mermaid TB, dàn ELK | 447 x 1825 | 4.08 | 49.3% | không đọc nổi |
| Mermaid TB, giãn cách 25 | 457 x 1509 | 3.30 | 59.6% | phải zoom |
| Mermaid LR, dàn mặc định | 3066 x 270 | 0.09 | 52.2% | phải zoom |
| D2 + ELK, chiều xuống | 496 x 2315 | 4.67 | 38.9% | không đọc nổi |
| D2 + ELK, chiều ngang | 3837 x 291 | 0.08 | 41.7% | không đọc nổi |
| PlantUML activity, 1 lane | 937 x 822 | 0.88 | 100% | nhìn một phát ăn ngay |
| PlantUML activity, 3 lane | 965 x 822 | 0.85 | 100% | nhìn một phát ăn ngay |
| PlantUML activity, 4 lane | 1185 x 822 | 0.69 | 100% | nhìn một phát ăn ngay |

Đây không phải chuyện engine nào "đẹp hơn". Mermaid và D2 cho ra dải ruy băng vì cả hai xếp
theo rank: mỗi bước một hàng, 15 bước tuần tự thành 15 hàng. Không có tuỳ chọn nào sửa được
điều đó: bộ dàn ELK cho Mermaid và việc giảm giãn cách xuống 25 đều đã đo, tỉ lệ khung không
nhúc nhích.

### Cách đo lại

Lấy thuộc tính viewBox trong thẻ svg gốc, hai số cuối là chiều rộng và chiều cao thật:

```bash
grep -o 'viewBox="[^"]*"' sodo.svg | head -1
```

---

## 3. Cái gì thật sự điều khiển hình dạng

### Cú pháp có cấu trúc nén chiều cao

PlantUML activity dùng if/else và repeat while lồng nhau, nên hai nhánh của một điểm rẽ được
đặt cạnh nhau theo chiều ngang. Mermaid flowchart là đồ thị phẳng: khai báo từng nút và từng
cạnh, nên bộ dàn không biết hai nút nào là hai nhánh của cùng một quyết định và cho mỗi nút
một hàng riêng.

Cùng 15 bước: PlantUML cao 822, Mermaid cao 1809. Chênh nhau hơn gấp đôi, chỉ vì cách mô tả.

### Lane biến trục vai trò thành chiều rộng

Giữ nguyên luồng, chỉ đổi số lane:

| Số lane | Kích thước | cao/rộng |
|---|---|---|
| 1 | 937 x 822 | 0.88 |
| 3 | 965 x 822 | 0.85 |
| 4 | 1185 x 822 | 0.69 |

Chiều cao đứng yên ở 822 vì số bước không đổi. Chiều rộng tăng vì mỗi lane chiếm thêm một cột.
Đây là núm vặn tỉ lệ khung trực tiếp nhất: sơ đồ đang quá cao thì tách vai trò ra thành lane,
đừng cố chỉnh giãn cách.

### Rút ra

| Tình huống | Làm gì |
|---|---|
| Luồng tuần tự dài, ít vai trò | Không dùng Mermaid flowchart. Dùng PlantUML activity. |
| Luồng đa vai trò | Dùng lane. Mỗi vai một lane, kể cả vai chỉ có một bước. |
| Vẫn cao quá 1200 sau khi đã tách lane | Cắt thành hai sơ đồ, đừng nén giãn cách |
| Cần điều khiển từng pixel | draw.io, theo mục 4 và 5 |
| Cần nhúng và tự dàn trong tài liệu | Mermaid, nhưng chấp nhận nó sẽ dài |

---

## 4. Luật chống mũi tên chồng chéo

Các luật dưới đây lấy từ bộ dàn tự động của định dạng BPMN trong gói diagram-kit, viết lại cho
draw.io. Chúng giải đúng những kiểu chồng chéo hay phải sửa tay nhất.

### 4.1. Cấp làn riêng cho từng đoạn dọc

Vấn đề: ba cạnh cùng chạy dọc trong một khoảng trống giữa hai lane thì vẽ đè lên nhau thành
một đường, không phân biệt được cạnh nào đi đâu.

Luật: mỗi đoạn dọc chạy trong cùng một khoảng trống được cấp một làn riêng, các làn cách nhau
24 pixel. Cạnh thứ nhất đi ở làn 0, cạnh thứ hai lệch 24, cạnh thứ ba lệch 48.

Cụ thể trong draw.io: thêm một điểm trung gian cho cạnh, đặt hoành độ bằng
hoành_độ_gốc cộng số_thứ_tự_làn nhân 24.

Khoảng trống phải đủ rộng chứa hết các làn. Công thức ở mục 5 đã tính sẵn phần này.

### 4.2. Đẩy cạnh quay lui ra mép

Vấn đề: một vòng lặp quay ngược lên trên, nếu vẽ đường thẳng, sẽ cắt ngang qua giữa sơ đồ và
đè lên mọi thứ nằm trên đường đi.

Luật: cạnh quay lui không đi xuyên giữa. Nó đi ra biên phải của vùng chứa, chạy dọc theo biên,
rồi mới vòng vào đích. Khoảng đẩy ra khỏi mép là 34 pixel.

Cách nhận biết cạnh quay lui: đi theo luồng từ điểm bắt đầu; gặp cạnh trỏ về một nút đang nằm
trên đường vừa đi qua thì đó là cạnh quay lui. Trong một sơ đồ vẽ tay, đó là mọi mũi tên có
nhãn kiểu "thử lại", "quay lại bổ sung", "chưa đạt".

### 4.3. Tách cổng ra khi một nút có nhiều nhánh

Vấn đề: một hình thoi có ba nhánh ra, cả ba cùng xuất phát từ một điểm thì ba mũi tên chụm
lại, không đọc được nhánh nào là nhánh nào, nhãn cũng đè nhau.

Luật: các cạnh cùng rời một nút phải lệch điểm xuất phát, bước lệch 18 pixel.

Trong draw.io, điểm xuất phát đặt bằng exitY theo tỉ lệ từ 0 đến 1. Hai nhánh thì dùng 0.25
và 0.75. Ba nhánh trở lên thì chia đều: 0.2, 0.4, 0.6, 0.8. Luật y hệt cho điểm tới, dùng
entryY.

---

## 5. Công thức toạ độ cho draw.io

Phần này để tính trước toạ độ rồi mới sinh file, thay vì thả hình ra rồi kéo.

### Chiều rộng hình

| Độ dài nhãn | Chiều rộng |
|---|---|
| tối đa 15 ký tự | 120 |
| 16 đến 25 ký tự | 160 |
| trên 25 ký tự | 200 |

Nhãn phải có khoảng trắng ít nhất mỗi 18 đến 20 ký tự. Một chuỗi dài không có khoảng trắng
thì không xuống dòng được và sẽ tràn ra khỏi hình, đè lên hình bên cạnh. Gặp trường hợp đó thì
diễn đạt lại bằng lời có khoảng trắng, hoặc nới hình cho chứa trọn chuỗi.

### Chiều cao và trục dọc trong một lane

| Loại hình | Chiều cao |
|---|---|
| bầu dục (bắt đầu, kết thúc) | 70 |
| chữ nhật (một bước xử lý) | 60 |
| hình thoi (điểm rẽ nhánh) | 80 |

Hình đầu tiên đặt ở tung độ 30. Hình tiếp theo đặt ở tung_độ_hình_trước cộng
chiều_cao_hình_trước cộng 20.

Các hình cùng một bước logic ở các lane khác nhau phải dùng chung một tung độ. Đây là thứ làm
sơ đồ đọc được theo hàng ngang.

### Chiều rộng lane

Một lane cần hai khoảng trống hai bên để chứa các đoạn dọc chạy trong nó:

```
khoảng trống một bên = 15 (cách viền) + số_đoạn_dọc_bên_đó x 15 + 15 (cách hình)
```

Đếm riêng bên trái và bên phải, hai bên thường không bằng nhau. Bên không có đoạn dọc nào chỉ
cần khoảng 30.

```
hàng rộng nhất = tổng chiều rộng các hình trên hàng đó + 20 cho mỗi khoảng giữa hai hình
chiều rộng lane = khoảng trống trái + hàng rộng nhất + khoảng trống phải, tối thiểu 160
```

Con số 15 cho mỗi đoạn dọc ở đây là bước lệch tối thiểu. Nếu áp luật 4.1 với bước 24 thì thay
15 bằng 24 trong công thức, nếu không các làn sẽ tràn ra ngoài khoảng trống đã tính.

### Toàn bộ khung

```
chiều rộng tổng = tổng chiều rộng các lane
chiều cao tổng = số bước của lane dài nhất x 80 + 100
```

Tính xong thì đối chiếu ngay với mục 1: chia 1600 cho chiều rộng tổng và 900 cho chiều cao
tổng, lấy số nhỏ hơn. Dưới 0.75 thì sửa cấu trúc ngay lúc này, đừng vẽ ra rồi mới sửa.

### Điểm ra và điểm vào của cạnh

Mọi cạnh phải ghi rõ cả bốn giá trị điểm ra và điểm vào. Không bao giờ để draw.io tự định
tuyến, vì đó chính là nguồn gốc của những đường đi vòng vèo phải sửa tay.

| Trường hợp | exitX | exitY | entryX | entryY |
|---|---|---|---|---|
| Sang lane bên phải | 1 | 0.5 | 0 | 0.5 |
| Sang lane bên trái | 0 | 0.5 | 1 | 0.5 |
| Cùng lane, đi xuống | 0.5 | 1 | 0.5 | 0 |

Cạnh đi lùi qua từ hai lane trở lên cần thêm một điểm trung gian, đặt ở hoành độ bằng
mép_trái_lane_nguồn trừ 30, tung độ bằng tâm hình nguồn. Không có điểm này thì đường sẽ cắt
xuyên qua các lane ở giữa.

Khuôn cạnh dùng chung, dán nguyên và chỉ thay bốn giá trị ra vào:

```
edgeStyle=orthogonalEdgeStyle;rounded=0;orthogonalLoop=1;jettySize=auto;html=1;
exitX=?;exitY=?;exitDx=0;exitDy=0;entryX=?;entryY=?;entryDx=0;entryDy=0;
```

Cạnh trong cùng một lane thì đặt thuộc tính parent bằng mã của lane đó. Cạnh đi qua nhiều lane
thì đặt parent bằng mã của khung ngoài cùng. Đặt sai chỗ này thì toạ độ điểm trung gian bị
tính theo gốc khác và đường đi lệch hẳn.

---

## 6. Tự soát trước khi coi là xong

1. Tính hệ số vừa khung theo mục 1. Dưới 0.75 thì quay lại mục 3, đừng sửa vặt.
2. Chiều cao tổng có quá 1200 không. Quá thì tách sơ đồ.
3. Mỗi nút có nhiều hơn một nhánh ra đã tách điểm xuất phát chưa (luật 4.3).
4. Mọi mũi tên quay lui đã đi vòng ra mép chưa, hay còn cắt ngang giữa (luật 4.2).
5. Có nhãn nào dài quá 18 ký tự mà không có khoảng trắng không.
6. Các bước cùng một mức ở các lane khác nhau có cùng tung độ không.

Với file draw.io, bước 3 và 4 kiểm được bằng máy:

```bash
python3 ~/.claude/skills/swimlane-flow/scripts/check1_structural.py sodo.drawio
```

Công cụ này bắt cạnh thiếu khai báo điểm ra vào và hình chồng nhau. Nó không bắt được đoạn dọc
trùng làn, cũng không tính hệ số vừa khung; hai thứ đó phải tự nhìn.
