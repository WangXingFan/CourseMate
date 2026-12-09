package classroom

import (
	"bytes"
	"context"
	"testing"

	"github.com/xuri/excelize/v2"
)

func TestExportStudentCredentialsPreservesLoginValuesAsText(t *testing.T) {
	credentials := []StudentCredential{
		{Username: "00123456789", DisplayName: "学号前导零", InitialPassword: "-Fixture_ABC123xy"},
		{Username: "20260000002", DisplayName: "连字符密码", InitialPassword: "z-Fixture_ABC123x"},
		{Username: "20260000003", DisplayName: "数字开头密码", InitialPassword: "0Fixture_ABC123xy"},
		{Username: "s20260004", DisplayName: "普通密码", InitialPassword: "mpFixtureABC123x"},
		{Username: "s20260005", DisplayName: "=1+1", InitialPassword: "=1+1"},
		{Username: "s20260006", DisplayName: "引号与逗号\",", InitialPassword: "0012345678901234"},
	}
	service, _ := newClassroomTestService()
	data, err := service.ExportStudentCredentials(context.Background(), 1, credentials)
	if err != nil {
		t.Fatal(err)
	}
	book, err := excelize.OpenReader(bytes.NewReader(data))
	if err != nil {
		t.Fatalf("open workbook: %v", err)
	}
	defer book.Close() //nolint:errcheck
	for row, credential := range credentials {
		want := []string{credential.Username, credential.DisplayName, credential.InitialPassword}
		for column, expected := range want {
			cell, err := excelize.CoordinatesToCellName(column+1, row+2)
			if err != nil {
				t.Fatal(err)
			}
			value, err := book.GetCellValue("Sheet1", cell)
			if err != nil || value != expected {
				t.Fatalf("%s = %q, want exact text %q (err %v)", cell, value, expected, err)
			}
			kind, err := book.GetCellType("Sheet1", cell)
			if err != nil || kind != excelize.CellTypeSharedString && kind != excelize.CellTypeInlineString {
				t.Fatalf("%s is not a text cell: %v %v", cell, kind, err)
			}
		}
	}
}
