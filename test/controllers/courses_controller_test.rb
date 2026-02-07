require "test_helper"

class CoursesControllerTest < ActionDispatch::IntegrationTest
  setup do
    @course = Course.create!(
      code: "TEST101",
      name: "テスト授業",
      instructor: "テスト教員",
      department: "テスト学科",
      semester: "前期",
      year: 2024,
      credits: 2,
      description: "テスト用の授業です"
    )
  end

  test "should get index" do
    get courses_url
    assert_response :success
    assert_select "h1", "授業を探そう"
  end

  test "should show course" do
    get course_url(@course)
    assert_response :success
    assert_select "h1", @course.name
  end

  teardown do
    @course.destroy if @course.persisted?
  end
end
