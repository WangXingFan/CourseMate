package exports

import (
	"bytes"
	"image"
	"image/color"
	"image/draw"
	"image/png"
	"math"

	"golang.org/x/image/font"
	"golang.org/x/image/font/opentype"
	"golang.org/x/image/math/fixed"
)

func abilityDiagram(r *analysisReport) ([]byte, error) {
	ttf, err := opentype.Parse(reportFont)
	if err != nil {
		return nil, err
	}
	face, err := opentype.NewFace(ttf, &opentype.FaceOptions{Size: 31, DPI: 72})
	if err != nil {
		return nil, err
	}
	defer face.Close()
	im := image.NewRGBA(image.Rect(0, 0, 1180, 430))
	navy := image.NewUniform(color.RGBA{28, 65, 97, 255})
	teal := image.NewUniform(color.RGBA{12, 127, 123, 255})
	orange := image.NewUniform(color.RGBA{193, 88, 31, 255})
	gray := image.NewUniform(color.RGBA{212, 225, 235, 255})
	rect := func(x, y, w, h int, c image.Image) {
		draw.Draw(im, image.Rect(x, y, x+w, y+h), c, image.Point{}, draw.Src)
	}
	rect(0, 0, 1180, 430, image.White)
	label := func(x, y int, s string, c image.Image) {
		d := font.Drawer{Dst: im, Src: c, Face: face, Dot: fixed.P(x, y)}
		d.DrawString(s)
	}
	line := func(a, b image.Point, c image.Image, width int) {
		for k := 0; k <= 500; k++ {
			x, y := a.X+(b.X-a.X)*k/500, a.Y+(b.Y-a.Y)*k/500
			rect(x-width, y-width, width*2+1, width*2+1, c)
		}
	}
	point := func(i int, v float64) image.Point {
		theta := float64(i) * 2 * math.Pi / 3
		return image.Pt(244+int(1.95*v*math.Sin(theta)), 253-int(1.95*v*math.Cos(theta)))
	}
	triangle := func(v [3]float64, c image.Image, thick int) {
		for i := range v {
			j := (i + 1) % 3
			line(point(i, v[i]), point(j, v[j]), c, thick)
		}
	}
	for v := 20.; v <= 100; v += 20 {
		triangle([3]float64{v, v, v}, gray, 1)
	}
	var values [3]float64
	for i, d := range r.skills {
		line(point(i, 0), point(i, 100), gray, 1)
		values[i] = *d.avg()
		top := 62 + i*112
		label(538, top, skillLabels[i], navy)
		label(980, top, pct(d.avg()), teal)
		rect(540, top+19, 590, 26, gray)
		rect(540, top+19, int(5.9*values[i]), 26, teal)
		rect(540+int(5.9*r.options.Threshold), top+12, 5, 40, orange)
	}
	t := r.options.Threshold
	triangle([3]float64{t, t, t}, orange, 2)
	triangle(values, teal, 3)
	label(182, 41, "实验操作", navy)
	label(318, 395, "独立求解", navy)
	label(22, 395, "规律判断", navy)
	rect(540, 380, 44, 6, teal)
	label(598, 394, "达成度", teal)
	rect(778, 380, 44, 6, orange)
	label(836, 394, "达标线 "+num(t)+"%", orange)
	var buf bytes.Buffer
	err = png.Encode(&buf, im)
	return buf.Bytes(), err
}
