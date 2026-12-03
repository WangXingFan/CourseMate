package teaching

import (
	"fmt"
	"sort"
	"strconv"
	"strings"
)

func HistoricalStatistics(cohorts []HistoricalCohort) HistoricalOverview {
	report := HistoricalOverview{Cohorts: []HistoricalCohort{}, Assessments: []HistoricalAssessment{}, Comparison: []HistoricalCohortSummary{}, Resources: HistoricalResourceSummary{Attendance: map[string]int{}}}
	people := map[string]bool{}
	totals := map[string]*HistoricalAssessment{}
	for _, cohort := range cohorts {
		summary := HistoricalCohortSummary{ID: cohort.ID, Name: cohort.Name, Term: cohort.Term, Baseline: cohort.Baseline, Enrollments: len(cohort.Students), Assessments: []HistoricalAssessment{}}
		finalSum := 0.0
		cohortTotals := map[string]*HistoricalAssessment{}
		for _, student := range cohort.Students {
			report.Enrollments++
			key := student.StudentNumber
			if key == "" {
				key = "uid:" + student.SourceUID
			}
			if key == "uid:" {
				key = fmt.Sprintf("row:%d", student.ID)
			}
			people[key] = true
			if student.Final != nil {
				summary.Graded++
				finalSum += *student.Final
				summary.Distribution[ScoreBand(*student.Final)]++
			}
			for _, resource := range student.Resources {
				if resource.Kind == "task" {
					report.Resources.TaskRecords++
					if resource.Values["状态"] == "已完成" {
						report.Resources.CompletedTasks++
					}
				} else if resource.Kind == "video" {
					report.Resources.VideoRecords++
					minutes, _ := strconv.ParseFloat(strings.TrimSuffix(resource.Values["观看时长"], "分钟"), 64)
					if minutes > 0 {
						report.Resources.WatchedVideos++
						report.Resources.WatchMinutes += minutes
					}
				}
			}
			for _, result := range student.Results {
				if result.Kind == "attendance" {
					report.Resources.Attendance[result.Status]++
					continue
				}
				if result.Kind != "homework" && result.Kind != "lab" {
					continue
				}
				key := result.Kind + ":" + result.Title
				item := totals[key]
				if item == nil {
					item = &HistoricalAssessment{Title: result.Title, Kind: result.Kind}
					totals[key] = item
				}
				if cohortTotals[key] == nil {
					cohortTotals[key] = &HistoricalAssessment{Title: result.Title, Kind: result.Kind}
				}
				for _, aggregate := range []*HistoricalAssessment{item, cohortTotals[key]} {
					aggregate.Expected++
					if result.Status == "已完成" || result.Status == "待批阅" {
						aggregate.Submitted++
					}
					if result.Score != nil {
						aggregate.Graded++
						aggregate.ScoreSum += *result.Score
						aggregate.Distribution[ScoreBand(*result.Score)]++
					}
				}
			}
		}
		summary.Mean = mean(finalSum, summary.Graded)
		for _, item := range cohortTotals {
			summary.Assessments = append(summary.Assessments, *item)
		}
		sort.Slice(summary.Assessments, func(i, j int) bool { return summary.Assessments[i].Title < summary.Assessments[j].Title })
		report.Comparison = append(report.Comparison, summary)
		cohort.Students = nil
		cohort.Daily = nil
		report.Cohorts = append(report.Cohorts, cohort)
	}
	report.People = len(people)
	for _, item := range totals {
		report.Assessments = append(report.Assessments, *item)
	}
	sort.Slice(report.Assessments, func(i, j int) bool { return report.Assessments[i].Title < report.Assessments[j].Title })
	return report
}

func ScoreBand(score float64) int {
	for band, lower := range []float64{90, 80, 70, 60} {
		if score >= lower {
			return 4 - band
		}
	}
	return 0
}
