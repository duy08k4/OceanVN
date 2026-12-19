use serde::Deserialize;
use utoipa::ToSchema;

use crate::config::r#enum::{UserRole, UserSex};

#[derive(Deserialize, ToSchema)]
pub struct AdminRequestLogin {
    #[schema(example = "example@gmail.com")]
    pub email: String,
    #[schema(example = "Yourpassword123@")]
    pub password: String
}

#[derive(Deserialize, ToSchema)]
pub struct AdminRequestRegister {
    #[schema(example = "Nguyen Van A")]
    pub name: String,
    #[schema(example = "example@gmail.com")]
    pub email: String,
    #[schema(example = "0000000000")]
    pub phone: Option<String>,
    #[serde(default)]
    pub role: Option<UserRole>,
    #[schema(example = "Yourpassword123@")]
    pub password: String,
    #[schema(example = "Yourpassword123@")]
    pub confirm_password: String
}

#[derive(Deserialize, ToSchema)]
pub struct UpdateMeRequest {
    #[schema(example = "Nguyen Van A")]
    pub name: Option<String>,
    #[schema(example = "0901234567")]
    pub phone: Option<String>,
    #[schema(example = "Ha Noi, Viet Nam")]
    pub address: Option<String>,
    pub sex: Option<UserSex>,
}

#[derive(Deserialize, ToSchema)]
pub struct ChangePasswordRequest {
    #[schema(example = "OldPassword123@")]
    pub current_password: String,
    #[schema(example = "NewPassword123@")]
    pub new_password: String,
    #[schema(example = "NewPassword123@")]
    pub confirm_password: String,
}

#[derive(Deserialize, ToSchema)]
pub struct VerifyEmailRequest {
    #[schema(example = "example@gmail.com")]
    pub email: String,
    #[schema(example = "123456")]
    pub otp: String,
}

#[derive(Deserialize, ToSchema)]
pub struct EmailActionRequest {
    #[schema(example = "example@gmail.com")]
    pub email: String,
}

#[derive(Deserialize, ToSchema)]
pub struct ResetPasswordRequest {
    #[schema(example = "example@gmail.com")]
    pub email: String,
    #[schema(example = "123456")]
    pub otp: String,
    #[schema(example = "NewPassword123@")]
    pub new_password: String,
    #[schema(example = "NewPassword123@")]
    pub confirm_password: String,
}
