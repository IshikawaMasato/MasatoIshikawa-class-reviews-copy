require "test_helper"

class SyllabusesControllerTest < ActionDispatch::IntegrationTest
  setup do
    @syllabus = syllabuses(:one)
  end

  test "should get index" do
    get syllabuses_url
    assert_response :success
  end

  test "should show syllabus" do
    get syllabus_url(@syllabus)
    assert_response :success
  end
end
