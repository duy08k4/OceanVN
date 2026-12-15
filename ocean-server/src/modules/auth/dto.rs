use serde::{Deserialize};
use utoipa::{ToSchema};

#[derive(Deserialize, ToSchema)]
pub struct AdminRequestLogin {
    #[schema(example = "example@gmail.com")]
    pub email: String,
    #[schema(example = "Yourpassword123@")]
    pub password: String
}

#[derive(Deserialize, ToSchema)]
pub struct AdminRequestRegister {
    #[schema(example = "example@gmail.com")]
    pub email: String,
    #[schema(example = "0000000000")]
    pub phone: Option<String>,
    #[schema(example = "Yourpassword123@")]
    pub password: String,
    #[schema(example = "Yourpassword123@")]
    pub confirm_password: String
}
