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
  description = "Initial container image. CI deploys new images after this, so Terraform ignores later changes."
  default     = "us-docker.pkg.dev/cloudrun/container/hello"
}
