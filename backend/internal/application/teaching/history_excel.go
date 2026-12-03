package teaching

import (
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strconv"
	"strings"

	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/teaching"
	"github.com/xuri/excelize/v2"
)

func cell(row []string, index int) string {
	if index < 0 || index >= len(row) {
		return ""
	}
	return strings.TrimSpace(row[index])
}
func number(value string) *float64 {
	v, err := strconv.ParseFloat(value, 64)
	if err != nil {
		return nil
	}
	return &v
}
func fields(header, row []string, start int) map[string]string {
	result := map[string]string{}
	for i := start; i < len(header); i++ {
		if header[i] != "" {
			result[header[i]] = cell(row, i)
		}
	}
	return result
}

var weightPattern = regexp.MustCompile(`^(.+)[(（]([0-9.]+)%[)）]$`)
var datePattern = regexp.MustCompile(`(20[0-9]{2})[-/]([0-9]{1,2})[-/][0-9]{1,2}`)

// ReadChaoxing retains blank scores and original statuses. Only completed,
// numeric marks contribute to grade statistics.
func ReadChaoxing(path, term string) (*domain.HistoricalCohort, error) {
	raw, err := os.ReadFile(path)
	if err != nil {
		return nil, err
	}
	book, err := excelize.OpenFile(path)
	if err != nil {
		return nil, err
	}
	defer book.Close()
	sheets := map[string][][]string{}
	for _, name := range book.GetSheetList() {
		rows, err := book.GetRows(name)
		if err != nil {
			return nil, fmt.Errorf("%s / %s: %w", path, name, err)
		}
		sheets[name] = rows
	}
	if _, empty := sheets["没有学生可统计"]; empty {
		return nil, nil
	}
	summary, ok := sheets["综合成绩"]
	if !ok || len(summary) < 3 {
		return nil, fmt.Errorf("%s: missing overall grade sheet header", path)
	}
	parts := strings.Split(strings.TrimSuffix(filepath.Base(path), filepath.Ext(path)), "_")
	if len(parts) < 3 {
		return nil, fmt.Errorf("%s: expected course_class_name filename", path)
	}
	checksum := sha256.Sum256(raw)
	cohort := &domain.HistoricalCohort{SourceID: parts[len(parts)-2], Name: parts[len(parts)-1], SourceFile: filepath.Base(path),
		Term: term, Fingerprint: hex.EncodeToString(checksum[:]), Baseline: true, Status: "completed",
		Weights: map[string]float64{}, Daily: []map[string]string{}, Students: []domain.HistoricalStudent{}}
	if cohort.Name == "新建班级" {
		cohort.Baseline = false
		cohort.Status = "unassigned"
	}
	metadata := strings.Join(summary[1], " ")
	for _, entry := range []struct {
		label  string
		target *string
	}{{"任课教师", &cohort.TeacherName}, {"导出时间", &cohort.ExportedAt}} {
		match := regexp.MustCompile(entry.label + `[：:]\s*([^\s]+)`).FindStringSubmatch(metadata)
		if len(match) > 1 {
			*entry.target = match[1]
		}
	}
	byNumber, byName := map[string]int{}, map[string][]int{}
	for _, row := range summary[3:] {
		name, studentNumber := cell(row, 1), cell(row, 2)
		if name == "" && studentNumber == "" {
			continue
		}
		student := domain.HistoricalStudent{Name: name, StudentNumber: studentNumber, IdentityStatus: "unmatched",
			Scores: map[string]*float64{}, Profile: fields(summary[2][:min(6, len(summary[2]))], row, 3),
			Progress: map[string]string{}, Discussion: map[string]string{}, Results: []domain.HistoricalResult{}, Resources: []domain.HistoricalResource{}}
		for i := 6; i < len(summary[2])-1; i++ {
			match := weightPattern.FindStringSubmatch(summary[2][i])
			if len(match) == 3 {
				weight, _ := strconv.ParseFloat(match[2], 64)
				cohort.Weights[match[1]] = weight
				student.Scores[summary[2][i]] = number(cell(row, i))
			}
		}
		student.Final = number(cell(row, len(summary[2])-1))
		if studentNumber != "" {
			if _, duplicate := byNumber[studentNumber]; duplicate {
				return nil, fmt.Errorf("%s: duplicate student number at row %d", path, len(cohort.Students)+4)
			}
			byNumber[studentNumber] = len(cohort.Students)
		}
		byName[name] = append(byName[name], len(cohort.Students))
		cohort.Students = append(cohort.Students, student)
	}
	locate := func(row []string, nameColumn, idColumn int) (*domain.HistoricalStudent, error) {
		name, id := cell(row, nameColumn), cell(row, idColumn)
		if name == "" && id == "" {
			return nil, nil
		}
		if id != "" {
			i, ok := byNumber[id]
			if ok {
				return &cohort.Students[i], nil
			}
		} else if indexes := byName[name]; len(indexes) == 1 {
			return &cohort.Students[indexes[0]], nil
		}
		return nil, fmt.Errorf("%s: detail row cannot be matched to roster", path)
	}
	periods := map[string]int{}
	for sheet, rows := range sheets {
		if len(rows) < 3 {
			continue
		}
		switch sheet {
		case "学生学习进度详情", "讨论参与详情", "综合成绩（各权重项百分制得分）":
			nameIndex, idIndex, start := 0, 1, 5
			if sheet != "讨论参与详情" {
				nameIndex, idIndex, start = 1, 2, 7
			}
			for _, row := range rows[3:] {
				student, err := locate(row, nameIndex, idIndex)
				if err != nil {
					return nil, err
				}
				if student == nil {
					continue
				}
				switch sheet {
				case "学生学习进度详情":
					student.SourceUID = cell(row, 0)
					student.Progress = fields(rows[2], row, start)
					student.Profile["入学年份"] = cell(row, 6)
				case "讨论参与详情":
					student.Discussion = fields(rows[2], row, start)
				default:
					for i := 6; i < len(rows[2])-1; i++ {
						student.Scores[rows[2][i]+" 百分制"] = number(cell(row, i))
					}
				}
			}
		case "作业统计", "考试统计", "章节测验统计", "签到详情统计":
			if len(rows) < 4 {
				continue
			}
			kind := map[string]string{"作业统计": "homework", "考试统计": "exam", "章节测验统计": "quiz", "签到详情统计": "attendance"}[sheet]
			for _, row := range rows[4:] {
				student, err := locate(row, 0, 1)
				if err != nil {
					return nil, err
				}
				if student == nil {
					continue
				}
				for i := 5; i < len(rows[3]); i++ {
					if rows[3][i] != "成绩" && !(kind == "attendance" && rows[3][i] == "状态") {
						continue
					}
					item := domain.HistoricalResult{Title: cell(rows[2], i), Kind: kind, SourceKey: fmt.Sprintf("%s:%d", sheet, i)}
					if kind == "attendance" {
						item.Status = cell(row, i)
					} else {
						item.Status = cell(row, i+2)
						item.SubmittedAt = cell(row, i+1)
						if item.Status == "已完成" {
							item.Score = number(cell(row, i))
						}
						if strings.Contains(item.Title, "实验") {
							item.Kind = "lab"
						}
						if match := datePattern.FindStringSubmatch(item.SubmittedAt); len(match) == 3 && kind == "homework" {
							month, _ := strconv.Atoi(match[2])
							semester := "春"
							if month >= 8 {
								semester = "秋"
							}
							periods[match[1]+semester]++
						}
					}
					student.Results = append(student.Results, item)
				}
			}
		case "任务点完成详情", "音视频观看详情":
			if len(rows) < 5 {
				continue
			}
			step, kind := 2, "task"
			if sheet == "音视频观看详情" {
				step, kind = 4, "video"
			}
			for _, row := range rows[5:] {
				student, err := locate(row, 0, 1)
				if err != nil {
					return nil, err
				}
				if student == nil {
					continue
				}
				chapter := ""
				for i := 5; i < len(rows[4]); i += step {
					if value := cell(rows[2], i); value != "" {
						chapter = value
					}
					values := map[string]string{}
					for j := 0; j < step; j++ {
						values[cell(rows[4], i+j)] = cell(row, i+j)
					}
					student.Resources = append(student.Resources, domain.HistoricalResource{Chapter: chapter, Title: cell(rows[3], i), Kind: kind, Values: values})
				}
			}
		case "章节学习次数":
			for _, row := range rows[3:] {
				if cell(row, 0) != "" {
					cohort.Daily = append(cohort.Daily, fields(rows[2], row, 0))
				}
			}
		}
	}
	if cohort.Term == "" {
		ordered := make([]string, 0, len(periods))
		for value := range periods {
			ordered = append(ordered, value)
		}
		sort.Slice(ordered, func(i, j int) bool {
			if periods[ordered[i]] == periods[ordered[j]] {
				return ordered[i] < ordered[j]
			}
			return periods[ordered[i]] > periods[ordered[j]]
		})
		cohort.Term = "待核对"
		if len(ordered) > 0 {
			cohort.Term = ordered[0]
		}
	}
	// Current-at-export cohorts are references, never completed historical baselines.
	exportPeriod := datePattern.FindStringSubmatch(cohort.ExportedAt)
	if len(exportPeriod) == 3 && cohort.Status == "completed" {
		month, _ := strconv.Atoi(exportPeriod[2])
		year, _ := strconv.Atoi(exportPeriod[1])
		season := "春"
		if month >= 8 {
			season = "秋"
		} else if month == 1 {
			year--
			season = "秋"
		}
		if cohort.Term == fmt.Sprintf("%d%s", year, season) {
			cohort.Status = "ongoing"
			cohort.Baseline = false
		}
	}
	cohort.KeepCoursework()
	return cohort, nil
}
