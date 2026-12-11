
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "app_settings": {
                  Row: {
                    "id": boolean,"open_signups": boolean,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: boolean,"open_signups"?: boolean,"updated_at"?: string
                  }
                  Update: {
                    "id"?: boolean,"open_signups"?: boolean,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"audit_log": {
                  Row: {
                    "action": string,"actor_user_id": string | null,"created_at": string,"entity_id": string | null,"entity_type": string,"id": string,"org_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_user_id"?: string | null,"created_at"?: string,"entity_id"?: string | null,"entity_type": string,"id"?: string,"org_id": string
                  }
                  Update: {
                    "action"?: string,"actor_user_id"?: string | null,"created_at"?: string,"entity_id"?: string | null,"entity_type"?: string,"id"?: string,"org_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_log_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"caregiver_invites": {
                  Row: {
                    "accepted_at": string | null,"accepted_by": string | null,"created_at": string,"email": string,"expires_at": string,"id": string,"invited_by": string | null,"org_id": string,"revoked_at": string | null,"role": string,"token_hash": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"created_at"?: string,"email": string,"expires_at": string,"id"?: string,"invited_by"?: string | null,"org_id": string,"revoked_at"?: string | null,"role"?: string,"token_hash": string,"updated_at"?: string
                  }
                  Update: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"created_at"?: string,"email"?: string,"expires_at"?: string,"id"?: string,"invited_by"?: string | null,"org_id"?: string,"revoked_at"?: string | null,"role"?: string,"token_hash"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "caregiver_invites_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"consents": {
                  Row: {
                    "accepted_at": string,"consent_version": string,"created_at": string,"id": string,"updated_at": string,"user_id": string,"withdrawn_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string,"consent_version": string,"created_at"?: string,"id"?: string,"updated_at"?: string,"user_id": string,"withdrawn_at"?: string | null
                  }
                  Update: {
                    "accepted_at"?: string,"consent_version"?: string,"created_at"?: string,"id"?: string,"updated_at"?: string,"user_id"?: string,"withdrawn_at"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"doctor_links": {
                  Row: {
                    "created_at": string,"created_by": string | null,"expires_at": string,"id": string,"profile_id": string,"snapshot": NonNullable<Json>,"token_hash": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"expires_at"?: string,"id"?: string,"profile_id": string,"snapshot": NonNullable<Json>,"token_hash": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"expires_at"?: string,"id"?: string,"profile_id"?: string,"snapshot"?: NonNullable<Json>,"token_hash"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "doctor_links_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"extraction_runs": {
                  Row: {
                    "created_at": string,"error_code": string | null,"id": string,"input_tokens": number | null,"latency_ms": number | null,"model": string,"output_tokens": number | null,"prompt_version": string,"provider": string,"raw_output": Json | null,"report_id": string,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"error_code"?: string | null,"id"?: string,"input_tokens"?: number | null,"latency_ms"?: number | null,"model": string,"output_tokens"?: number | null,"prompt_version": string,"provider": string,"raw_output"?: Json | null,"report_id": string,"status": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"error_code"?: string | null,"id"?: string,"input_tokens"?: number | null,"latency_ms"?: number | null,"model"?: string,"output_tokens"?: number | null,"prompt_version"?: string,"provider"?: string,"raw_output"?: Json | null,"report_id"?: string,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "extraction_runs_report_id_fkey"
      columns: ["report_id"]
isOneToOne: false
      referencedRelation: "reports"
      referencedColumns: ["id"]
    }
                  ]
                },"organization_members": {
                  Row: {
                    "created_at": string,"org_id": string,"role": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"org_id": string,"role": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"org_id"?: string,"role"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "organization_members_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"organizations": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"name": string,"plan": string,"type": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"name": string,"plan"?: string,"type"?: string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"name"?: string,"plan"?: string,"type"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "organizations_plan_fkey"
      columns: ["plan"]
isOneToOne: false
      referencedRelation: "plans"
      referencedColumns: ["id"]
    }
                  ]
                },"plans": {
                  Row: {
                    "created_at": string,"id": string,"max_profiles": number | null,"max_reports_per_month": number | null,"name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id": string,"max_profiles"?: number | null,"max_reports_per_month"?: number | null,"name": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"max_profiles"?: number | null,"max_reports_per_month"?: number | null,"name"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "consent_at": string | null,"consent_state": string,"consent_token_expires_at": string | null,"consent_token_hash": string | null,"created_at": string,"created_by": string | null,"date_of_birth": string | null,"display_name": string,"guardian_attested_at": string | null,"id": string,"org_id": string,"relation_to_owner": string,"sex": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "consent_at"?: string | null,"consent_state"?: string,"consent_token_expires_at"?: string | null,"consent_token_hash"?: string | null,"created_at"?: string,"created_by"?: string | null,"date_of_birth"?: string | null,"display_name": string,"guardian_attested_at"?: string | null,"id"?: string,"org_id": string,"relation_to_owner"?: string,"sex"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "consent_at"?: string | null,"consent_state"?: string,"consent_token_expires_at"?: string | null,"consent_token_hash"?: string | null,"created_at"?: string,"created_by"?: string | null,"date_of_birth"?: string | null,"display_name"?: string,"guardian_attested_at"?: string | null,"id"?: string,"org_id"?: string,"relation_to_owner"?: string,"sex"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"rate_limits": {
                  Row: {
                    "count": number,"key": string,"window_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "count"?: number,"key": string,"window_start": string
                  }
                  Update: {
                    "count"?: number,"key"?: string,"window_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"recheck_plans": {
                  Row: {
                    "created_at": string,"due_date": string,"id": string,"note": string | null,"profile_id": string,"set_by": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"due_date": string,"id"?: string,"note"?: string | null,"profile_id": string,"set_by": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"due_date"?: string,"id"?: string,"note"?: string | null,"profile_id"?: string,"set_by"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "recheck_plans_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"report_summaries": {
                  Row: {
                    "created_at": string,"facts": NonNullable<Json>,"generator": string,"model": string | null,"prompt_version": string | null,"report_id": string,"text": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"facts": NonNullable<Json>,"generator": string,"model"?: string | null,"prompt_version"?: string | null,"report_id": string,"text": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"facts"?: NonNullable<Json>,"generator"?: string,"model"?: string | null,"prompt_version"?: string | null,"report_id"?: string,"text"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "report_summaries_report_id_fkey"
      columns: ["report_id"]
isOneToOne: true
      referencedRelation: "reports"
      referencedColumns: ["id"]
    }
                  ]
                },"report_texts": {
                  Row: {
                    "created_at": string,"extractor_version": string,"raw_text": string,"report_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"extractor_version": string,"raw_text": string,"report_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"extractor_version"?: string,"raw_text"?: string,"report_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "report_texts_report_id_fkey"
      columns: ["report_id"]
isOneToOne: true
      referencedRelation: "reports"
      referencedColumns: ["id"]
    }
                  ]
                },"reports": {
                  Row: {
                    "collected_at": string | null,"confirmed_at": string | null,"confirmed_by": string | null,"created_at": string,"file_path": string,"file_sha256": string,"id": string,"lab_name": string | null,"org_id": string,"page_count": number | null,"profile_id": string,"report_date": string | null,"source": string,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "collected_at"?: string | null,"confirmed_at"?: string | null,"confirmed_by"?: string | null,"created_at"?: string,"file_path": string,"file_sha256": string,"id"?: string,"lab_name"?: string | null,"org_id": string,"page_count"?: number | null,"profile_id": string,"report_date"?: string | null,"source"?: string,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "collected_at"?: string | null,"confirmed_at"?: string | null,"confirmed_by"?: string | null,"created_at"?: string,"file_path"?: string,"file_sha256"?: string,"id"?: string,"lab_name"?: string | null,"org_id"?: string,"page_count"?: number | null,"profile_id"?: string,"report_date"?: string | null,"source"?: string,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reports_profile_id_org_id_fkey"
      columns: ["profile_id","org_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id","org_id"]
    }
                  ]
                },"signup_allowlist": {
                  Row: {
                    "created_at": string,"email": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email": string
                  }
                  Update: {
                    "created_at"?: string,"email"?: string
                  }
                  Relationships: [
                    
                  ]
                },"test_aliases": {
                  Row: {
                    "alias_normalized": string,"confidence": number | null,"created_at": string,"source": string,"test_id": string | null,"updated_at": string,"verified": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "alias_normalized": string,"confidence"?: number | null,"created_at"?: string,"source": string,"test_id"?: string | null,"updated_at"?: string,"verified"?: boolean
                  }
                  Update: {
                    "alias_normalized"?: string,"confidence"?: number | null,"created_at"?: string,"source"?: string,"test_id"?: string | null,"updated_at"?: string,"verified"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "test_aliases_test_id_fkey"
      columns: ["test_id"]
isOneToOne: false
      referencedRelation: "test_definitions"
      referencedColumns: ["id"]
    }
                  ]
                },"test_definitions": {
                  Row: {
                    "canonical_name": string,"canonical_unit": string | null,"category": string,"created_at": string,"id": string,"loinc_code": string | null,"plain_description": string,"sensitive": boolean,"short_name": string,"slug": string,"updated_at": string,"value_type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "canonical_name": string,"canonical_unit"?: string | null,"category": string,"created_at"?: string,"id"?: string,"loinc_code"?: string | null,"plain_description": string,"sensitive"?: boolean,"short_name": string,"slug": string,"updated_at"?: string,"value_type"?: string
                  }
                  Update: {
                    "canonical_name"?: string,"canonical_unit"?: string | null,"category"?: string,"created_at"?: string,"id"?: string,"loinc_code"?: string | null,"plain_description"?: string,"sensitive"?: boolean,"short_name"?: string,"slug"?: string,"updated_at"?: string,"value_type"?: string
                  }
                  Relationships: [
                    
                  ]
                },"test_results": {
                  Row: {
                    "attention": (string)[],"comparator": string | null,"created_at": string,"edited_by_user": boolean,"grounding_ok": boolean,"id": string,"lab_flag": string | null,"original_ai_value": string | null,"original_name": string,"page_number": number | null,"profile_id": string,"ref_high": number | null,"ref_low": number | null,"ref_text": string | null,"report_id": string,"section": string | null,"sort_order": number,"status": string,"test_id": string | null,"unit_canonical": string | null,"unit_raw": string | null,"updated_at": string,"value_canonical": number | null,"value_numeric": number | null,"value_raw": string,"value_text": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "attention"?: (string)[],"comparator"?: string | null,"created_at"?: string,"edited_by_user"?: boolean,"grounding_ok"?: boolean,"id"?: string,"lab_flag"?: string | null,"original_ai_value"?: string | null,"original_name": string,"page_number"?: number | null,"profile_id": string,"ref_high"?: number | null,"ref_low"?: number | null,"ref_text"?: string | null,"report_id": string,"section"?: string | null,"sort_order"?: number,"status"?: string,"test_id"?: string | null,"unit_canonical"?: string | null,"unit_raw"?: string | null,"updated_at"?: string,"value_canonical"?: number | null,"value_numeric"?: number | null,"value_raw": string,"value_text"?: string | null
                  }
                  Update: {
                    "attention"?: (string)[],"comparator"?: string | null,"created_at"?: string,"edited_by_user"?: boolean,"grounding_ok"?: boolean,"id"?: string,"lab_flag"?: string | null,"original_ai_value"?: string | null,"original_name"?: string,"page_number"?: number | null,"profile_id"?: string,"ref_high"?: number | null,"ref_low"?: number | null,"ref_text"?: string | null,"report_id"?: string,"section"?: string | null,"sort_order"?: number,"status"?: string,"test_id"?: string | null,"unit_canonical"?: string | null,"unit_raw"?: string | null,"updated_at"?: string,"value_canonical"?: number | null,"value_numeric"?: number | null,"value_raw"?: string,"value_text"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "test_results_report_id_profile_id_fkey"
      columns: ["report_id","profile_id"]
isOneToOne: false
      referencedRelation: "reports"
      referencedColumns: ["id","profile_id"]
    },{
      foreignKeyName: "test_results_test_id_fkey"
      columns: ["test_id"]
isOneToOne: false
      referencedRelation: "test_definitions"
      referencedColumns: ["id"]
    }
                  ]
                },"treatment_events": {
                  Row: {
                    "created_at": string,"dose": string | null,"event_date": string,"id": string,"label": string,"medicine": string | null,"notes": string | null,"profile_id": string,"type": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"dose"?: string | null,"event_date": string,"id"?: string,"label": string,"medicine"?: string | null,"notes"?: string | null,"profile_id": string,"type": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"dose"?: string | null,"event_date"?: string,"id"?: string,"label"?: string,"medicine"?: string | null,"notes"?: string | null,"profile_id"?: string,"type"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "treatment_events_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"unit_conversions": {
                  Row: {
                    "created_at": string,"factor": number,"from_unit": string,"offset": number,"source_citation": string,"test_id": string,"to_unit": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"factor": number,"from_unit": string,"offset"?: number,"source_citation": string,"test_id": string,"to_unit": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"factor"?: number,"from_unit"?: string,"offset"?: number,"source_citation"?: string,"test_id"?: string,"to_unit"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "unit_conversions_test_id_fkey"
      columns: ["test_id"]
isOneToOne: false
      referencedRelation: "test_definitions"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "confirmed_results": {
                  Row: {
                    "attention": (string)[],"collected_at": string | null,"comparator": string | null,"created_at": string,"edited_by_user": boolean,"grounding_ok": boolean,"id": string,"lab_flag": string | null,"lab_name": string | null,"original_ai_value": string | null,"original_name": string,"page_number": number | null,"profile_id": string,"ref_high": number | null,"ref_low": number | null,"ref_text": string | null,"report_date": string | null,"report_id": string,"section": string | null,"sort_order": number,"status": string,"test_id": string | null,"unit_canonical": string | null,"unit_raw": string | null,"updated_at": string,"value_canonical": number | null,"value_numeric": number | null,"value_raw": string,"value_text": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "test_results_report_id_profile_id_fkey"
      columns: ["report_id","profile_id"]
isOneToOne: false
      referencedRelation: "reports"
      referencedColumns: ["id","profile_id"]
    },{
      foreignKeyName: "test_results_test_id_fkey"
      columns: ["test_id"]
isOneToOne: false
      referencedRelation: "test_definitions"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "accept_invite":
{ Args: { "p_token": string }; Returns: string
                           },
"attest_patient_consent":
{ Args: { "p_profile": string }; Returns: undefined
                           },
"can_see_profile":
{ Args: { "p_profile": string }; Returns: boolean
                           },
"can_see_report":
{ Args: { "p_report": string }; Returns: boolean
                           },
"can_write_org":
{ Args: { "p_org": string }; Returns: boolean
                           },
"confirm_report":
{ Args: { "p_report": string }; Returns: undefined
                           },
"doctor_link_sheet":
{ Args: { "p_token": string }; Returns: Json
                           },
"give_patient_consent":
{ Args: { "p_token": string }; Returns: undefined
                           },
"is_client":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_org_member":
{ Args: { "p_org": string }; Returns: boolean
                           },
"is_org_owner":
{ Args: { "p_org": string }; Returns: boolean
                           },
"is_profile_steward":
{ Args: { "p_profile": string }; Returns: boolean
                           },
"normalize_alias":
{ Args: { "p": string }; Returns: string
                           },
"object_allowed":
{ Args: { "p_name": string,"p_write": boolean }; Returns: boolean
                           },
"org_role":
{ Args: { "p_org": string }; Returns: string
                           },
"patient_consent_request":
{ Args: { "p_token": string }; Returns: {
              "family": string,"person": string
            }[]
                           },
"pause_patient_consent":
{ Args: { "p_profile": string }; Returns: undefined
                           },
"profile_org":
{ Args: { "p_profile": string }; Returns: string
                           },
"rate_limit_hit":
{ Args: { "p_key": string,"p_max": number,"p_window_seconds": number }; Returns: boolean
                           },
"report_org":
{ Args: { "p_report": string }; Returns: string
                           },
"request_patient_consent":
{ Args: { "p_profile": string }; Returns: string
                           },
"try_uuid":
{ Args: { "p": string }; Returns: string
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const
