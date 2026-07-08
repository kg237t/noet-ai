export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      achievements: {
        Row: {
          code: string
          created_at: string
          description: string
          emoji: string
          id: string
          name: string
          xp_reward: number
        }
        Insert: {
          code: string
          created_at?: string
          description: string
          emoji?: string
          id?: string
          name: string
          xp_reward?: number
        }
        Update: {
          code?: string
          created_at?: string
          description?: string
          emoji?: string
          id?: string
          name?: string
          xp_reward?: number
        }
        Relationships: []
      }
      activation_codes: {
        Row: {
          code: string
          created_at: string
          created_by: string | null
          duration_days: number
          expires_at: string | null
          id: string
          notes: string | null
          plan: Database["public"]["Enums"]["plan_tier"]
          status: Database["public"]["Enums"]["code_status"]
          used_at: string | null
          used_by: string | null
        }
        Insert: {
          code: string
          created_at?: string
          created_by?: string | null
          duration_days?: number
          expires_at?: string | null
          id?: string
          notes?: string | null
          plan?: Database["public"]["Enums"]["plan_tier"]
          status?: Database["public"]["Enums"]["code_status"]
          used_at?: string | null
          used_by?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string | null
          duration_days?: number
          expires_at?: string | null
          id?: string
          notes?: string | null
          plan?: Database["public"]["Enums"]["plan_tier"]
          status?: Database["public"]["Enums"]["code_status"]
          used_at?: string | null
          used_by?: string | null
        }
        Relationships: []
      }
      cached_notes: {
        Row: {
          chapter_title: string | null
          class_level: string | null
          content_hash: string
          created_at: string
          kind: string
          notes: Json
          subject: string | null
        }
        Insert: {
          chapter_title?: string | null
          class_level?: string | null
          content_hash: string
          created_at?: string
          kind?: string
          notes: Json
          subject?: string | null
        }
        Update: {
          chapter_title?: string | null
          class_level?: string | null
          content_hash?: string
          created_at?: string
          kind?: string
          notes?: Json
          subject?: string | null
        }
        Relationships: []
      }
      class_members: {
        Row: {
          class_id: string
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          role: string
          student_no: string | null
          user_id: string
        }
        Insert: {
          class_id: string
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          role?: string
          student_no?: string | null
          user_id: string
        }
        Update: {
          class_id?: string
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          role?: string
          student_no?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_members_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      classes: {
        Row: {
          class_level: string | null
          created_at: string
          description: string | null
          id: string
          institution_id: string | null
          join_code: string
          name: string
          owner_id: string
          subject: string | null
          updated_at: string
        }
        Insert: {
          class_level?: string | null
          created_at?: string
          description?: string | null
          id?: string
          institution_id?: string | null
          join_code: string
          name: string
          owner_id: string
          subject?: string | null
          updated_at?: string
        }
        Update: {
          class_level?: string | null
          created_at?: string
          description?: string | null
          id?: string
          institution_id?: string | null
          join_code?: string
          name?: string
          owner_id?: string
          subject?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      daily_quiz_attempts: {
        Row: {
          answers: Json | null
          created_at: string
          id: string
          quiz_id: string
          score: number
          time_seconds: number
          total: number
          user_id: string
          xp_earned: number
        }
        Insert: {
          answers?: Json | null
          created_at?: string
          id?: string
          quiz_id: string
          score: number
          time_seconds?: number
          total: number
          user_id: string
          xp_earned?: number
        }
        Update: {
          answers?: Json | null
          created_at?: string
          id?: string
          quiz_id?: string
          score?: number
          time_seconds?: number
          total?: number
          user_id?: string
          xp_earned?: number
        }
        Relationships: [
          {
            foreignKeyName: "daily_quiz_attempts_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "daily_quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_quizzes: {
        Row: {
          chapter_title: string
          class_level: string
          created_at: string
          id: string
          questions: Json
          quiz_date: string
          subject: string
        }
        Insert: {
          chapter_title: string
          class_level: string
          created_at?: string
          id?: string
          questions: Json
          quiz_date: string
          subject: string
        }
        Update: {
          chapter_title?: string
          class_level?: string
          created_at?: string
          id?: string
          questions?: Json
          quiz_date?: string
          subject?: string
        }
        Relationships: []
      }
      institution_members: {
        Row: {
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          institution_id: string
          role: string
          user_id: string
        }
        Insert: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          institution_id: string
          role: string
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          institution_id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "institution_members_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
        ]
      }
      institutions: {
        Row: {
          city: string | null
          code: string
          contact_email: string | null
          contact_phone: string | null
          created_at: string
          created_by: string | null
          id: string
          kind: string
          name: string
          plan: string
          principal_name: string | null
          status: string
          updated_at: string
        }
        Insert: {
          city?: string | null
          code: string
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          name: string
          plan?: string
          principal_name?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          city?: string | null
          code?: string
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          name?: string
          plan?: string
          principal_name?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      ncert_pdf_cache: {
        Row: {
          fetched_at: string
          pdf_base64: string
          size_bytes: number
          url: string
          url_hash: string
        }
        Insert: {
          fetched_at?: string
          pdf_base64: string
          size_bytes: number
          url: string
          url_hash: string
        }
        Update: {
          fetched_at?: string
          pdf_base64?: string
          size_bytes?: number
          url?: string
          url_hash?: string
        }
        Relationships: []
      }
      partners: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          logo_url: string | null
          name: string
          sort_order: number
          tagline: string | null
          updated_at: string
          website_url: string | null
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          logo_url?: string | null
          name: string
          sort_order?: number
          tagline?: string | null
          updated_at?: string
          website_url?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          logo_url?: string | null
          name?: string
          sort_order?: number
          tagline?: string | null
          updated_at?: string
          website_url?: string | null
        }
        Relationships: []
      }
      payment_requests: {
        Row: {
          activation_code_id: string | null
          admin_notes: string | null
          amount_inr: number
          created_at: string
          email: string
          full_name: string
          id: string
          mobile: string
          reviewed_at: string | null
          reviewer_id: string | null
          screenshot_path: string | null
          status: Database["public"]["Enums"]["payment_status"]
          updated_at: string
          upi_txn_id: string
          user_id: string
        }
        Insert: {
          activation_code_id?: string | null
          admin_notes?: string | null
          amount_inr?: number
          created_at?: string
          email: string
          full_name: string
          id?: string
          mobile: string
          reviewed_at?: string | null
          reviewer_id?: string | null
          screenshot_path?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          updated_at?: string
          upi_txn_id: string
          user_id: string
        }
        Update: {
          activation_code_id?: string | null
          admin_notes?: string | null
          amount_inr?: number
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          mobile?: string
          reviewed_at?: string | null
          reviewer_id?: string | null
          screenshot_path?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          updated_at?: string
          upi_txn_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_requests_activation_code_id_fkey"
            columns: ["activation_code_id"]
            isOneToOne: false
            referencedRelation: "activation_codes"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_emoji: string | null
          class_level: string | null
          created_at: string
          email: string | null
          full_name: string | null
          last_active_date: string | null
          level: number
          longest_streak: number
          mobile: string | null
          notes_used_this_month: number
          papers_used_this_month: number
          plan: Database["public"]["Enums"]["plan_tier"]
          premium_expires_at: string | null
          streak_days: number
          updated_at: string
          usage_reset_at: string
          user_id: string
          xp: number
        }
        Insert: {
          avatar_emoji?: string | null
          class_level?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          last_active_date?: string | null
          level?: number
          longest_streak?: number
          mobile?: string | null
          notes_used_this_month?: number
          papers_used_this_month?: number
          plan?: Database["public"]["Enums"]["plan_tier"]
          premium_expires_at?: string | null
          streak_days?: number
          updated_at?: string
          usage_reset_at?: string
          user_id: string
          xp?: number
        }
        Update: {
          avatar_emoji?: string | null
          class_level?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          last_active_date?: string | null
          level?: number
          longest_streak?: number
          mobile?: string | null
          notes_used_this_month?: number
          papers_used_this_month?: number
          plan?: Database["public"]["Enums"]["plan_tier"]
          premium_expires_at?: string | null
          streak_days?: number
          updated_at?: string
          usage_reset_at?: string
          user_id?: string
          xp?: number
        }
        Relationships: []
      }
      saved_notes: {
        Row: {
          class_level: string
          content_hash: string | null
          created_at: string
          exam_questions: Json | null
          id: string
          kind: string
          notes: Json
          source: string
          subject: string
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          class_level: string
          content_hash?: string | null
          created_at?: string
          exam_questions?: Json | null
          id?: string
          kind?: string
          notes: Json
          source: string
          subject: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          class_level?: string
          content_hash?: string | null
          created_at?: string
          exam_questions?: Json | null
          id?: string
          kind?: string
          notes?: Json
          source?: string
          subject?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      self_attempts: {
        Row: {
          ai_feedback: Json | null
          answers: Json
          class_level: string | null
          created_at: string
          id: string
          max_score: number | null
          paper: Json
          score: number | null
          subject: string | null
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          ai_feedback?: Json | null
          answers?: Json
          class_level?: string | null
          created_at?: string
          id?: string
          max_score?: number | null
          paper: Json
          score?: number | null
          subject?: string | null
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          ai_feedback?: Json | null
          answers?: Json
          class_level?: string | null
          created_at?: string
          id?: string
          max_score?: number | null
          paper?: Json
          score?: number | null
          subject?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      teachers: {
        Row: {
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          updated_at: string
          user_id: string
          verified: boolean
        }
        Insert: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          updated_at?: string
          user_id: string
          verified?: boolean
        }
        Update: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          updated_at?: string
          user_id?: string
          verified?: boolean
        }
        Relationships: []
      }
      test_questions: {
        Row: {
          correct_option: number | null
          created_at: string
          id: string
          idx: number
          kind: string
          marks: number
          model_answer: string | null
          options: Json | null
          prompt: string
          test_id: string
        }
        Insert: {
          correct_option?: number | null
          created_at?: string
          id?: string
          idx?: number
          kind?: string
          marks?: number
          model_answer?: string | null
          options?: Json | null
          prompt: string
          test_id: string
        }
        Update: {
          correct_option?: number | null
          created_at?: string
          id?: string
          idx?: number
          kind?: string
          marks?: number
          model_answer?: string | null
          options?: Json | null
          prompt?: string
          test_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "test_questions_test_id_fkey"
            columns: ["test_id"]
            isOneToOne: false
            referencedRelation: "tests"
            referencedColumns: ["id"]
          },
        ]
      }
      test_submissions: {
        Row: {
          ai_feedback: Json | null
          answers: Json
          created_at: string
          id: string
          max_score: number | null
          reviewed_at: string | null
          score: number | null
          status: string
          student_id: string
          submitted_at: string
          test_id: string
        }
        Insert: {
          ai_feedback?: Json | null
          answers?: Json
          created_at?: string
          id?: string
          max_score?: number | null
          reviewed_at?: string | null
          score?: number | null
          status?: string
          student_id: string
          submitted_at?: string
          test_id: string
        }
        Update: {
          ai_feedback?: Json | null
          answers?: Json
          created_at?: string
          id?: string
          max_score?: number | null
          reviewed_at?: string | null
          score?: number | null
          status?: string
          student_id?: string
          submitted_at?: string
          test_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "test_submissions_test_id_fkey"
            columns: ["test_id"]
            isOneToOne: false
            referencedRelation: "tests"
            referencedColumns: ["id"]
          },
        ]
      }
      tests: {
        Row: {
          class_id: string
          class_level: string | null
          created_at: string
          created_by: string
          description: string | null
          duration_minutes: number
          id: string
          status: string
          subject: string | null
          title: string
          total_marks: number
          updated_at: string
        }
        Insert: {
          class_id: string
          class_level?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          duration_minutes?: number
          id?: string
          status?: string
          subject?: string | null
          title: string
          total_marks?: number
          updated_at?: string
        }
        Update: {
          class_id?: string
          class_level?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          duration_minutes?: number
          id?: string
          status?: string
          subject?: string | null
          title?: string
          total_marks?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tests_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      user_achievements: {
        Row: {
          achievement_id: string
          id: string
          unlocked_at: string
          user_id: string
        }
        Insert: {
          achievement_id: string
          id?: string
          unlocked_at?: string
          user_id: string
        }
        Update: {
          achievement_id?: string
          id?: string
          unlocked_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_achievements_achievement_id_fkey"
            columns: ["achievement_id"]
            isOneToOne: false
            referencedRelation: "achievements"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      xp_events: {
        Row: {
          amount: number
          created_at: string
          id: string
          kind: string
          meta: Json | null
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          id?: string
          kind: string
          meta?: Json | null
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          kind?: string
          meta?: Json | null
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_class_member: {
        Args: { _class: string; _uid: string }
        Returns: boolean
      }
      is_class_teacher: {
        Args: { _class: string; _uid: string }
        Returns: boolean
      }
      is_institution_admin: {
        Args: { _inst: string; _uid: string }
        Returns: boolean
      }
      is_institution_member: {
        Args: { _inst: string; _uid: string }
        Returns: boolean
      }
      is_super_admin: { Args: { _uid: string }; Returns: boolean }
      is_teacher: { Args: { _uid: string }; Returns: boolean }
      is_test_member: {
        Args: { _test: string; _uid: string }
        Returns: boolean
      }
      is_test_teacher: {
        Args: { _test: string; _uid: string }
        Returns: boolean
      }
      redeem_activation_code: { Args: { _code: string }; Returns: Json }
    }
    Enums: {
      app_role: "admin" | "user"
      code_status: "unused" | "used" | "revoked"
      payment_status: "pending" | "approved" | "rejected"
      plan_tier: "free" | "premium" | "unlimited"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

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
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user"],
      code_status: ["unused", "used", "revoked"],
      payment_status: ["pending", "approved", "rejected"],
      plan_tier: ["free", "premium", "unlimited"],
    },
  },
} as const
