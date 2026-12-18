package exports

import (
	"archive/zip"
	"bytes"
	"encoding/xml"
	"fmt"
	"strings"
)

type analysisDoc struct {
	strings.Builder
	radar []byte
}

func escapeWord(value string) string {
	var buf bytes.Buffer
	_ = xml.EscapeText(&buf, []byte(value))
	return buf.String()
}
func run(text string, size int, color string, bold bool) string {
	weight := ""
	if bold {
		weight = "<w:b/>"
	}
	return fmt.Sprintf(`<w:r><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="微软雅黑"/>%s<w:color w:val="%s"/><w:sz w:val="%d"/></w:rPr><w:t xml:space="preserve">%s</w:t></w:r>`, weight, color, size, escapeWord(text))
}
func (w *analysisDoc) text(body string) {
	fmt.Fprintf(w, `<w:p><w:pPr><w:spacing w:before="64" w:after="66" w:line="332" w:lineRule="exact"/></w:pPr>%s</w:p>`, run(body, 21, "20394F", false))
}
func (w *analysisDoc) heading(body string) {
	fmt.Fprintf(w, `<w:p><w:pPr><w:keepNext/><w:spacing w:before="156" w:after="90"/><w:outlineLvl w:val="1"/></w:pPr>%s</w:p>`, run(body, 25, "165582", true))
}
func (w *analysisDoc) title(r *analysisReport, title string) {
	fmt.Fprintf(w, `<w:p><w:pPr><w:keepNext/><w:spacing w:after="95"/></w:pPr>%s</w:p><w:p><w:pPr><w:keepNext/><w:spacing w:after="100"/><w:outlineLvl w:val="0"/></w:pPr>%s</w:p>`, run(strings.Join([]string{r.course, r.class, r.term, r.teacher}, "   "), 19, "136B64", true), run(title, 33, "102D4B", true))
	w.text(r.scope() + "    ·    " + r.generated + "（北京时间）")
}

// Widths are integer percentages. Header rows repeat on long sample tables.
func (w *analysisDoc) table(widths []int, rows [][]string) {
	w.WriteString(`<w:tbl><w:tblPr><w:tblW w:w="9600" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="52" w:type="dxa"/><w:left w:w="84" w:type="dxa"/><w:bottom w:w="52" w:type="dxa"/><w:right w:w="84" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>`)
	for _, width := range widths {
		fmt.Fprintf(w, `<w:gridCol w:w="%d"/>`, width*96)
	}
	w.WriteString("</w:tblGrid>")
	for i, row := range rows {
		w.WriteString("<w:tr><w:trPr><w:cantSplit/>")
		if i == 0 {
			w.WriteString("<w:tblHeader/>")
		}
		w.WriteString("</w:trPr>")
		for j, value := range row {
			bg, fg := "F1F6FA", "19384E"
			if i%2 == 0 {
				bg = "FFFFFF"
			}
			if i == 0 {
				bg, fg = "1F5075", "FFFFFF"
			}
			if strings.HasPrefix(value, "@bar:") {
				bg, fg = "DCF2EE", "096559"
				value = strings.TrimPrefix(value, "@bar:")
			}
			if strings.HasPrefix(value, "@heat:") {
				var v float64
				value = strings.TrimPrefix(value, "@heat:")
				_, _ = fmt.Sscanf(value, "%f", &v)
				switch {
				case v >= 90:
					bg, fg = "15685F", "FFFFFF"
				case v >= 75:
					bg = "B7E2D9"
				case v >= 60:
					bg = "DDEAFE"
				default:
					bg = "FBE1D6"
				}
			}
			align := "center"
			if j == 0 || widths[j] > 28 {
				align = "left"
			}
			fmt.Fprintf(w, `<w:tc><w:tcPr><w:tcW w:w="%d" w:type="dxa"/><w:shd w:fill="%s"/><w:vAlign w:val="center"/></w:tcPr><w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="266" w:lineRule="exact"/><w:jc w:val="%s"/></w:pPr>%s</w:p></w:tc>`, widths[j]*96, bg, align, run(value, 19, fg, i == 0))
		}
		w.WriteString("</w:tr>")
	}
	w.WriteString("</w:tbl>")
}
func (w *analysisDoc) nextPage() {
	w.WriteString(`<w:p><w:pPr><w:spacing w:after="0"/></w:pPr><w:r><w:br w:type="page"/></w:r></w:p>`)
}
func (w *analysisDoc) picture() {
	w.WriteString(`<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><wp:extent cx="5310000" cy="1935000"/><wp:docPr id="1" name="三维能力达成图"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="0" name="ability.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="5310000" cy="1935000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`)
}
func analysisWord(r *analysisReport, format string) (*File, error) {
	w := &analysisDoc{}
	title := "应用前后教学效果对比与学情改善分析报告"
	if format == "skills" {
		title = "学习记录样本及课程能力达成度分析报告"
		img, err := abilityDiagram(r)
		if err != nil {
			return nil, err
		}
		w.radar = img
		w.title(r, title)
		w.skillsReport(r)
	} else {
		w.title(r, title)
		w.effectsReport(r)
	}
	parts := map[string]string{
		"[Content_Types].xml": `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`,
		"_rels/.rels":         `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
		"word/document.xml":   `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>` + w.String() + `<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:left="1153" w:right="1153" w:top="1080" w:bottom="1080" w:header="500" w:footer="500" w:gutter="0"/></w:sectPr></w:body></w:document>`,
	}
	if len(w.radar) > 0 {
		parts["word/media/ability.png"] = string(w.radar)
		parts["word/_rels/document.xml.rels"] = `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/ability.png"/></Relationships>`
	}
	var buf bytes.Buffer
	z := zip.NewWriter(&buf)
	for path, part := range parts {
		entry, err := z.Create(path)
		if err != nil {
			return nil, err
		}
		if _, err = entry.Write([]byte(part)); err != nil {
			return nil, err
		}
	}
	if err := z.Close(); err != nil {
		return nil, err
	}
	return &File{safeName(r.class+"_"+title) + ".docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", buf.Bytes()}, nil
}
