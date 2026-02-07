require "application_system_test_case"

class SyllabusesTest < ApplicationSystemTestCase
  setup do
    @syllabus = syllabuses(:one)
  end

  test "visiting the index" do
    visit syllabuses_url
    assert_selector "h1", text: "Syllabuses"
  end

  test "should show syllabus details" do
    visit syllabuses_url
    click_on "Show this syllabus", match: :first

    assert_text @syllabus.name
    assert_text @syllabus.code
  end

  test "should navigate between index and show pages" do
    visit syllabus_url(@syllabus)

    # Check that we can see syllabus details
    assert_text @syllabus.name
    assert_text @syllabus.code

    # Click back to index (use specific scope to avoid navigation bar link)
    within "main" do
      click_on "授業一覧"
    end
    assert_selector "h1", text: "Syllabuses"

    # Check we can see the syllabus in the list
    assert_text @syllabus.name
  end

  test "should display syllabus information correctly" do
    visit syllabus_url(@syllabus)

    # Verify syllabus information is displayed
    assert_text @syllabus.name
    assert_text @syllabus.code

    # Verify navigation links exist
    assert_link "授業一覧"
    assert_link "戻る"
  end
end
