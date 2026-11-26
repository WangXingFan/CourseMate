package exports

import (
	"fmt"
	"math"

	lab "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/labassessment"
	"github.com/go-pdf/fpdf"
)

type reportSeries struct {
	label  string
	points []lab.Point
}

type reportPlot struct {
	title  string
	series []reportSeries
}

func reportPaperFigures(p *fpdf.Fpdf, paper lab.Paper, emit func(string)) {
	plots := []reportPlot{}
	if len(paper.Observations) > 0 {
		labels := map[string]string{"baseline": "基准测试", "double": "幅度加倍测试", "shift": "输入时移测试"}
		for _, observation := range paper.Observations {
			title := labels[observation.ID]
			if title == "" {
				title = observation.ID
			}
			plots = append(plots, reportPlot{title, []reportSeries{{"输入", observation.Input}, {"输出", observation.Output}}})
		}
	} else if len(paper.Reference) > 0 {
		series := []reportSeries{{"题目给定波形", paper.Reference}}
		if paper.TaskID == "L1-3" {
			baseline := make([]lab.Point, len(paper.Reference))
			for i, point := range paper.Reference {
				baseline[i] = lab.Point{X: point.X, Y: 1 + math.Exp(-point.X)}
			}
			series = []reportSeries{{"调整前", baseline}, {"调整后", paper.Reference}}
		}
		plots = append(plots, reportPlot{"题目波形", series})
	}
	if len(plots) == 0 {
		return
	}
	if p.GetY()+65 > 277 {
		p.AddPage()
	}
	p.Ln(3)
	y := p.GetY()
	width := (174 - float64(len(plots)-1)*6) / float64(len(plots))
	for index, plot := range plots {
		x := 18 + float64(index)*(width+6)
		p.SetXY(x, y)
		p.SetFont("noto", "", 10)
		p.CellFormat(width, 6, plot.title, "", 0, "L", false, 0, "")
		emit("题目图形：" + plot.title)
		xmin, xmax, ymin, ymax := math.Inf(1), math.Inf(-1), 0., 0.
		for _, series := range plot.series {
			for _, point := range series.points {
				xmin, xmax = math.Min(xmin, point.X), math.Max(xmax, point.X)
				ymin, ymax = math.Min(ymin, point.Y), math.Max(ymax, point.Y)
			}
			if len(series.points) > 0 {
				first, last := series.points[0], series.points[len(series.points)-1]
				emit(fmt.Sprintf("%s：起点 (%.4g s, %.4g)，末点 (%.4g s, %.4g)。", series.label, first.X, first.Y, last.X, last.Y))
			}
		}
		if xmax <= xmin {
			xmax = xmin + 1
		}
		if ymax <= ymin {
			ymax = ymin + 1
		}
		ymax += (ymax - ymin) * .12
		left, top, w, h := x+10, y+17, width-14, 31.
		px := func(v float64) float64 { return left + (v-xmin)/(xmax-xmin)*w }
		py := func(v float64) float64 { return top + h - (v-ymin)/(ymax-ymin)*h }
		p.SetFont("noto", "", 8)
		p.SetLineWidth(.15)
		for tick := 0; tick <= 2; tick++ {
			value := ymin + (ymax-ymin)*float64(tick)/2
			p.SetDrawColor(220, 224, 230)
			p.Line(left, py(value), left+w, py(value))
			p.SetXY(x, py(value)-2)
			p.CellFormat(9, 4, fmt.Sprintf("%.2g", value), "", 0, "R", false, 0, "")
			value = xmin + (xmax-xmin)*float64(tick)/2
			p.SetXY(px(value)-5, top+h+1)
			p.CellFormat(10, 4, fmt.Sprintf("%.2g", value), "", 0, "C", false, 0, "")
		}
		p.SetDrawColor(110, 120, 130)
		p.Line(left, top, left, top+h)
		p.Line(left, py(0), left+w, py(0))
		for i, series := range plot.series {
			p.SetDrawColor(33, 56, 76)
			p.SetDashPattern(nil, 0)
			if i == 1 {
				p.SetDrawColor(150, 70, 50)
				p.SetDashPattern([]float64{1.3, .6}, 0)
			}
			p.SetLineWidth(.4)
			legendX := x + float64(i)*(width/2)
			p.Line(legendX, y+11, legendX+6, y+11)
			p.SetXY(legendX+7, y+8)
			p.CellFormat(width/2-7, 6, series.label, "", 0, "L", false, 0, "")
			for j := 1; j < len(series.points); j++ {
				a, b := series.points[j-1], series.points[j]
				p.Line(px(a.X), py(a.Y), px(b.X), py(b.Y))
			}
		}
		p.SetDashPattern(nil, 0)
		p.SetLineWidth(.2)
		p.SetXY(left, top+h+6)
		p.CellFormat(w, 5, "时间 / s", "", 0, "C", false, 0, "")
	}
	p.SetXY(18, y+60)
}
