require "test_helper"

class UserTest < ActiveSupport::TestCase
  def setup
    @user = User.new(
      email: "test@example.com",
      password: "StrongPass123!",
      password_confirmation: "StrongPass123!",
      name: "テストユーザー",
      student_id: "S1234"
    )
  end

  test "should be valid with valid attributes" do
    assert @user.valid?
  end

  test "should require email" do
    @user.email = nil
    assert_not @user.valid?
    assert_includes @user.errors[:email], "can't be blank"
  end

  test "should require unique email" do
    create_user_with_strong_password(email: "test@example.com")
    @user.email = "test@example.com"
    assert_not @user.valid?
    assert_includes @user.errors[:email], "has already been taken"
  end

  test "should require name" do
    @user.name = nil
    assert_not @user.valid?
    assert_includes @user.errors[:name], "can't be blank"
  end

  test "should require password with minimum length" do
    @user.password = @user.password_confirmation = "a" * 7
    assert_not @user.valid?
    assert_includes @user.errors[:password], "is too short (minimum is 8 characters)"
  end

  test "should accept valid email formats" do
    valid_emails = %w[user@example.com test.user@example.com user+tag@example.com]
    valid_emails.each do |email|
      @user.email = email
      assert @user.valid?, "#{email} should be valid"
    end
  end

  test "should require valid email format" do
    invalid_emails = [ "user", "@example.com", "user@" ]
    invalid_emails.each do |email|
      @user.email = email
      assert_not @user.valid?, "#{email} should be invalid"
    end
  end

  test "should require password strength" do
    weak_passwords = [ "password", "12345678", "abcdefgh", "Password" ]
    weak_passwords.each do |password|
      @user.password = @user.password_confirmation = password
      assert_not @user.valid?, "#{password} should be considered weak"
    end
  end

  test "should accept strong password" do
    strong_passwords = [ "StrongPass123!", "MySecure@Pass1", "Complex#Pass99" ]
    strong_passwords.each do |password|
      @user.password = @user.password_confirmation = password
      assert @user.valid?, "#{password} should be considered strong"
    end
  end

  test "should require unique student_id" do
    create_user_with_strong_password(student_id: "S1234")
    @user.student_id = "S1234"
    assert_not @user.valid?
    assert_includes @user.errors[:student_id], "has already been taken"
  end

  test "should allow blank student_id" do
    @user.student_id = ""
    assert @user.valid?
  end

  test "should validate student_id format" do
    valid_ids = %w[S1234 ABC123 student001]
    valid_ids.each do |id|
      @user.student_id = id
      assert @user.valid?, "#{id} should be valid"
    end

    invalid_ids = [ "S-123", "S 123", "S@123" ]
    invalid_ids.each do |id|
      @user.student_id = id
      assert_not @user.valid?, "#{id} should be invalid"
    end
  end

  test "should have secure password" do
    assert @user.respond_to?(:authenticate)
  end

  test "should downcase email before saving" do
    mixed_case_email = "Test@ExAmPlE.COM"
    user = create_user_with_strong_password(email: mixed_case_email)
    assert_equal mixed_case_email.downcase, user.email
  end

  test "should be active by default" do
    user = create_user_with_strong_password
    assert user.active?
  end

  test "active scope should return only active users" do
    active_user = create_user_with_strong_password(active: true)
    inactive_user = create_user_with_strong_password(active: false)

    active_users = User.active
    assert_includes active_users, active_user
    assert_not_includes active_users, inactive_user
  end

  test "display_name should return name or fallback" do
    user = create_user_with_strong_password(name: "Test User")
    assert_equal "Test User", user.display_name

    user.update_columns(name: "")  # Skip validations for test
    assert_equal "ユーザー#{user.id}", user.display_name
  end

  test "reviewed? should return true if user has reviewed the course" do
    # Skip this test until Course model is implemented
    skip "Course model not yet implemented"
  end

  test "should not expose sensitive information in to_s" do
    user = create_user_with_strong_password
    to_s_result = user.to_s
    assert_no_match(/password/, to_s_result)
    assert_no_match(/email/, to_s_result)
    assert_match(/User##{user.id}/, to_s_result)
  end

  test "should not expose sensitive information in inspect" do
    user = create_user_with_strong_password
    inspect_result = user.inspect
    assert_match(/FILTERED/, inspect_result)
    assert_no_match(/#{user.email}/, inspect_result)
  end

  private

  def create_user_with_strong_password(attributes = {})
    default_attrs = {
      email: "test#{rand(10000)}@example.com",
      password: "StrongPass123!",
      password_confirmation: "StrongPass123!",
      name: "テストユーザー"
    }
    User.create!(default_attrs.merge(attributes))
  end
end
