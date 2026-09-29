variable "project_id" {
  type        = string
  description = "GCP project ID"
}

variable "region" {
  type    = string
  default = "us-central1"
}

variable "billing_account_id" {
  type        = string
  description = "Billing account for the budget alert (Billing > Account management)"
}

variable "monthly_budget_usd" {
  type    = number
  default = 20
}

variable "alert_email" {
  type        = string
  description = "Where budget and uptime alerts go"
}

variable "api_image" {
  type        = string
  description = "Initial image. Build and push the API before applying; Terraform ignores later image deployments."
}

variable "admin_uids" {
  type        = list(string)
  description = "Firebase UIDs allowed to review reports"
  default     = []
}
variable "cors_origins" {
  type        = list(string)
  description = "Explicit web origins; native mobile requests do not need CORS"
  default     = []
}
