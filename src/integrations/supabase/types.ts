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
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      cash_movements: {
        Row: {
          amount_cents: number
          cash_session_id: string
          created_at: string
          id: string
          movement_type: string
          operator_id: string
          reason: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          cash_session_id: string
          created_at?: string
          id?: string
          movement_type: string
          operator_id: string
          reason: string
        }
        Update: {
          amount_cents?: number
          cash_session_id?: string
          created_at?: string
          id?: string
          movement_type?: string
          operator_id?: string
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "cash_movements_cash_session_id_fkey"
            columns: ["cash_session_id"]
            isOneToOne: false
            referencedRelation: "cash_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      cash_sessions: {
        Row: {
          closed_at: string | null
          closing_counted_cents: number | null
          closing_notes: string
          created_at: string
          id: string
          opened_at: string
          opening_cents: number
          operator_id: string
          status: string
          unit_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          closing_counted_cents?: number | null
          closing_notes?: string
          created_at?: string
          id?: string
          opened_at?: string
          opening_cents?: number
          operator_id: string
          status?: string
          unit_id?: string | null
          updated_at?: string
        }
        Update: {
          closed_at?: string | null
          closing_counted_cents?: number | null
          closing_notes?: string
          created_at?: string
          id?: string
          opened_at?: string
          opening_cents?: number
          operator_id?: string
          status?: string
          unit_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cash_sessions_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "restaurant_units"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_neighborhoods: {
        Row: {
          available: boolean
          created_at: string
          display_order: number
          fee_cents: number
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          available?: boolean
          created_at?: string
          display_order?: number
          fee_cents?: number
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          available?: boolean
          created_at?: string
          display_order?: number
          fee_cents?: number
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      employee_access: {
        Row: {
          approved_by: string | null
          job_title: string | null
          role: string
          status: string
          unit_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          approved_by?: string | null
          job_title?: string | null
          role?: string
          status?: string
          unit_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          approved_by?: string | null
          job_title?: string | null
          role?: string
          status?: string
          unit_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "employee_access_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "restaurant_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_access_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      employee_convenio_settlements: {
        Row: {
          created_at: string
          created_by: string
          employee_id: string
          id: string
          period_end: string
          period_start: string
          total_cents: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          employee_id: string
          id?: string
          period_end: string
          period_start: string
          total_cents: number
        }
        Update: {
          created_at?: string
          created_by?: string
          employee_id?: string
          id?: string
          period_end?: string
          period_start?: string
          total_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "employee_convenio_settlements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_convenio_settlements_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ingredients: {
        Row: {
          active: boolean
          average_cost_cents: number
          created_at: string
          current_stock: number
          id: string
          minimum_stock: number
          name: string
          unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          average_cost_cents?: number
          created_at?: string
          current_stock?: number
          id?: string
          minimum_stock?: number
          name: string
          unit: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          average_cost_cents?: number
          created_at?: string
          current_stock?: number
          id?: string
          minimum_stock?: number
          name?: string
          unit?: string
          updated_at?: string
        }
        Relationships: []
      }
      menu_items: {
        Row: {
          available: boolean
          category: string
          created_at: string
          description: string
          display_order: number
          featured: boolean
          id: string
          image_url: string | null
          included_sides: number
          name: string
          price_cents: number
          protein_group: string
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          available?: boolean
          category: string
          created_at?: string
          description?: string
          display_order?: number
          featured?: boolean
          id?: string
          image_url?: string | null
          included_sides?: number
          name: string
          price_cents: number
          protein_group?: string
          slug: string
          updated_at?: string
        }
        Update: {
          available?: boolean
          category?: string
          created_at?: string
          description?: string
          display_order?: number
          featured?: boolean
          id?: string
          image_url?: string | null
          included_sides?: number
          name?: string
          price_cents?: number
          protein_group?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      menu_options: {
        Row: {
          available: boolean
          created_at: string
          description: string
          display_order: number
          id: string
          image_url: string | null
          name: string
          option_group: string
          price_cents: number
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          available?: boolean
          created_at?: string
          description?: string
          display_order?: number
          id?: string
          image_url?: string | null
          name: string
          option_group: string
          price_cents?: number
          slug: string
          updated_at?: string
        }
        Update: {
          available?: boolean
          created_at?: string
          description?: string
          display_order?: number
          id?: string
          image_url?: string | null
          name?: string
          option_group?: string
          price_cents?: number
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      order_items: {
        Row: {
          created_at: string
          id: string
          item_name: string
          menu_item_id: string | null
          notes: string
          order_id: string
          quantity: number
          selections: NonNullable<Json>
          unit_price_cents: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          item_name: string
          menu_item_id?: string | null
          notes?: string
          order_id: string
          quantity: number
          selections?: NonNullable<Json>
          unit_price_cents: number
        }
        Update: {
          created_at?: string
          id?: string
          item_name?: string
          menu_item_id?: string | null
          notes?: string
          order_id?: string
          quantity?: number
          selections?: NonNullable<Json>
          unit_price_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_menu_item_id_fkey"
            columns: ["menu_item_id"]
            isOneToOne: false
            referencedRelation: "menu_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_payments: {
        Row: {
          amount_cents: number
          cash_session_id: string | null
          convenio_employee_id: string | null
          convenio_settlement_id: string | null
          created_at: string
          id: string
          order_id: string
          payment_method: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          cash_session_id?: string | null
          convenio_employee_id?: string | null
          convenio_settlement_id?: string | null
          created_at?: string
          id?: string
          order_id: string
          payment_method: string
        }
        Update: {
          amount_cents?: number
          cash_session_id?: string | null
          convenio_employee_id?: string | null
          convenio_settlement_id?: string | null
          created_at?: string
          id?: string
          order_id?: string
          payment_method?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_payments_cash_session_id_fkey"
            columns: ["cash_session_id"]
            isOneToOne: false
            referencedRelation: "cash_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_payments_convenio_employee_id_fkey"
            columns: ["convenio_employee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_payments_convenio_settlement_fkey"
            columns: ["convenio_settlement_id"]
            isOneToOne: false
            referencedRelation: "employee_convenio_settlements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_payments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          address: string | null
          address_complement: string | null
          address_number: string | null
          cash_session_id: string | null
          change_for_cents: number | null
          client_sale_id: string | null
          coupon_code: string | null
          created_at: string
          customer_id: string | null
          customer_name: string
          customer_phone: string
          delivery_driver_id: string | null
          delivery_fee_cents: number
          discount_cents: number
          fulfillment_type: string
          id: string
          neighborhood_id: string | null
          notes: string
          operator_id: string | null
          order_number: number
          order_source: string
          payment_method: string
          promotion_name: string | null
          ready_at: string | null
          status: string
          subtotal_cents: number
          table_id: string | null
          table_label: string | null
          total_cents: number
          tracking_token: string
          unit_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          address_complement?: string | null
          address_number?: string | null
          cash_session_id?: string | null
          change_for_cents?: number | null
          client_sale_id?: string | null
          coupon_code?: string | null
          created_at?: string
          customer_id?: string | null
          customer_name: string
          customer_phone: string
          delivery_driver_id?: string | null
          delivery_fee_cents?: number
          discount_cents?: number
          fulfillment_type: string
          id?: string
          neighborhood_id?: string | null
          notes?: string
          operator_id?: string | null
          order_number?: never
          order_source?: string
          payment_method: string
          promotion_name?: string | null
          ready_at?: string | null
          status?: string
          subtotal_cents: number
          table_id?: string | null
          table_label?: string | null
          total_cents: number
          tracking_token?: string
          unit_id?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          address_complement?: string | null
          address_number?: string | null
          cash_session_id?: string | null
          change_for_cents?: number | null
          client_sale_id?: string | null
          coupon_code?: string | null
          created_at?: string
          customer_id?: string | null
          customer_name?: string
          customer_phone?: string
          delivery_driver_id?: string | null
          delivery_fee_cents?: number
          discount_cents?: number
          fulfillment_type?: string
          id?: string
          neighborhood_id?: string | null
          notes?: string
          operator_id?: string | null
          order_number?: never
          order_source?: string
          payment_method?: string
          promotion_name?: string | null
          ready_at?: string | null
          status?: string
          subtotal_cents?: number
          table_id?: string | null
          table_label?: string | null
          total_cents?: number
          tracking_token?: string
          unit_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_cash_session_id_fkey"
            columns: ["cash_session_id"]
            isOneToOne: false
            referencedRelation: "cash_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_neighborhood_id_fkey"
            columns: ["neighborhood_id"]
            isOneToOne: false
            referencedRelation: "delivery_neighborhoods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_table_id_fkey"
            columns: ["table_id"]
            isOneToOne: false
            referencedRelation: "restaurant_tables"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "restaurant_units"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          contact_address: string
          created_at: string
          display_name: string
          id: string
          phone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          contact_address?: string
          created_at?: string
          display_name?: string
          id: string
          phone?: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          contact_address?: string
          created_at?: string
          display_name?: string
          id?: string
          phone?: string
          updated_at?: string
        }
        Relationships: []
      }
      promotion_coupon_recoveries: {
        Row: {
          created_at: string
          customer_id: string
          fingerprint: string
          id: string
          requested_name: string
          requested_phone: string
          status: string
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id: string
          fingerprint: string
          id?: string
          requested_name: string
          requested_phone: string
          status?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          created_at?: string
          customer_id?: string
          fingerprint?: string
          id?: string
          requested_name?: string
          requested_phone?: string
          status?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "promotion_coupon_recoveries_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "promotion_customers"
            referencedColumns: ["id"]
          },
        ]
      }
      promotion_coupons: {
        Row: {
          code: string
          created_at: string
          customer_id: string
          id: string
          order_id: string | null
          promotion_id: string
          redeemed_at: string | null
          redeemed_by: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          customer_id: string
          id?: string
          order_id?: string | null
          promotion_id: string
          redeemed_at?: string | null
          redeemed_by?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          customer_id?: string
          id?: string
          order_id?: string | null
          promotion_id?: string
          redeemed_at?: string | null
          redeemed_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "promotion_coupons_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "promotion_customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "promotion_coupons_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "promotion_coupons_promotion_id_fkey"
            columns: ["promotion_id"]
            isOneToOne: false
            referencedRelation: "promotions"
            referencedColumns: ["id"]
          },
        ]
      }
      promotion_customers: {
        Row: {
          address: string
          created_at: string
          email: string
          id: string
          name: string
          phone: string
        }
        ComputedFields: never
        Insert: {
          address: string
          created_at?: string
          email?: string
          id?: string
          name: string
          phone: string
        }
        Update: {
          address?: string
          created_at?: string
          email?: string
          id?: string
          name?: string
          phone?: string
        }
        Relationships: []
      }
      promotion_visits: {
        Row: {
          accessed_at: string
          active_at_access: boolean
          customer_id: string | null
          fingerprint: string
          id: string
          promotion_id: string
          registered_at: string | null
        }
        ComputedFields: never
        Insert: {
          accessed_at?: string
          active_at_access: boolean
          customer_id?: string | null
          fingerprint: string
          id?: string
          promotion_id: string
          registered_at?: string | null
        }
        Update: {
          accessed_at?: string
          active_at_access?: boolean
          customer_id?: string | null
          fingerprint?: string
          id?: string
          promotion_id?: string
          registered_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "promotion_visits_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "promotion_customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "promotion_visits_promotion_id_fkey"
            columns: ["promotion_id"]
            isOneToOne: false
            referencedRelation: "promotions"
            referencedColumns: ["id"]
          },
        ]
      }
      promotions: {
        Row: {
          active: boolean
          created_at: string
          custom_code: string | null
          description: string
          discount_type: string
          discount_value: number
          expires_at: string | null
          id: string
          image_path: string | null
          name: string
          participant_limit: number | null
          token: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          custom_code?: string | null
          description?: string
          discount_type?: string
          discount_value?: number
          expires_at?: string | null
          id?: string
          image_path?: string | null
          name: string
          participant_limit?: number | null
          token?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          custom_code?: string | null
          description?: string
          discount_type?: string
          discount_value?: number
          expires_at?: string | null
          id?: string
          image_path?: string | null
          name?: string
          participant_limit?: number | null
          token?: string
        }
        Relationships: []
      }
      recipe_components: {
        Row: {
          created_at: string
          id: string
          ingredient_id: string
          quantity: number
          target_id: string
          target_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          ingredient_id: string
          quantity: number
          target_id: string
          target_type: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          ingredient_id?: string
          quantity?: number
          target_id?: string
          target_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "recipe_components_ingredient_id_fkey"
            columns: ["ingredient_id"]
            isOneToOne: false
            referencedRelation: "ingredients"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_tables: {
        Row: {
          active: boolean
          created_at: string
          id: string
          label: string
          number: number
          unit_id: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          label?: string
          number: number
          unit_id?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          label?: string
          number?: number
          unit_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_tables_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "restaurant_units"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_units: {
        Row: {
          active: boolean
          address: string
          created_at: string
          id: string
          name: string
          neighborhood: string
          phone: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          address?: string
          created_at?: string
          id?: string
          name: string
          neighborhood: string
          phone?: string
        }
        Update: {
          active?: boolean
          address?: string
          created_at?: string
          id?: string
          name?: string
          neighborhood?: string
          phone?: string
        }
        Relationships: []
      }
      sandwich_extras: {
        Row: {
          applies_to: string
          available: boolean
          created_at: string
          description: string
          display_order: number
          id: string
          image_url: string | null
          name: string
          price_cents: number
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          applies_to?: string
          available?: boolean
          created_at?: string
          description?: string
          display_order?: number
          id?: string
          image_url?: string | null
          name: string
          price_cents?: number
          slug: string
          updated_at?: string
        }
        Update: {
          applies_to?: string
          available?: boolean
          created_at?: string
          description?: string
          display_order?: number
          id?: string
          image_url?: string | null
          name?: string
          price_cents?: number
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      stock_movements: {
        Row: {
          created_at: string
          id: string
          ingredient_id: string
          movement_type: string
          operator_id: string | null
          quantity: number
          reason: string
          source_order_item_id: string | null
          unit_cost_cents: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          ingredient_id: string
          movement_type: string
          operator_id?: string | null
          quantity: number
          reason?: string
          source_order_item_id?: string | null
          unit_cost_cents?: number | null
        }
        Update: {
          created_at?: string
          id?: string
          ingredient_id?: string
          movement_type?: string
          operator_id?: string | null
          quantity?: number
          reason?: string
          source_order_item_id?: string | null
          unit_cost_cents?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_ingredient_id_fkey"
            columns: ["ingredient_id"]
            isOneToOne: false
            referencedRelation: "ingredients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_source_order_item_id_fkey"
            columns: ["source_order_item_id"]
            isOneToOne: false
            referencedRelation: "order_items"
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
        ComputedFields: never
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
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      begin_promotion_visit: {
        Args: { _fingerprint: string; _token: string }
        Returns: string
      }
      can_access_unit: { Args: { _unit_id: string }; Returns: boolean }
      close_employee_convenio_period: {
        Args: {
          _employee_id: string
          _period_end: string
          _period_start: string
        }
        Returns: string
      }
      deduct_stock_for_order_item: {
        Args: { _order_item_id: string }
        Returns: undefined
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_promotion_image: { Args: { _path: string }; Returns: boolean }
      is_public_menu_image: { Args: { _name: string }; Returns: boolean }
      is_staff: { Args: { _user_id: string }; Returns: boolean }
      issue_promotion_coupon: {
        Args: {
          _address: string
          _email: string
          _name: string
          _phone: string
          _token: string
          _visit_id: string
        }
        Returns: string
      }
      manage_employee_access: {
        Args: {
          _role: string
          _status: string
          _unit_id: string
          _user_id: string
        }
        Returns: undefined
      }
      order_period_summary: {
        Args: { _end: string; _start: string }
        Returns: {
          all_count: number
          average_cents: number
          cancelled_count: number
          counter_cents: number
          online_cents: number
          total_cents: number
          valid_count: number
        }[]
      }
      place_online_order: {
        Args: { _items: Json; _order: Json }
        Returns: {
          order_number: number
          total_cents: number
          tracking_token: string
        }[]
      }
      promotion_contact_name: { Args: { _name: string }; Returns: string }
      public_promotion_details: {
        Args: { _token: string }
        Returns: {
          active: boolean
          custom_code: string
          description: string
          discount_type: string
          discount_value: number
          expires_at: string
          name: string
          participant_count: number
          participant_limit: number
        }[]
      }
      quote_promotion_coupon: {
        Args: {
          _code: string
          _name: string
          _phone: string
          _subtotal: number
        }
        Returns: {
          discount_cents: number
          promotion_name: string
        }[]
      }
      read_public_promotion: {
        Args: { _token: string }
        Returns: {
          active: boolean
          description: string
          name: string
        }[]
      }
      read_public_promotion_image: { Args: { _token: string }; Returns: string }
      record_stock_movement: {
        Args: {
          _ingredient_id: string
          _movement_type: string
          _quantity: number
          _reason: string
          _unit_cost_cents: number
        }
        Returns: undefined
      }
      redeem_counter_coupon: {
        Args: { _id: string; _operator: string }
        Returns: undefined
      }
      register_promotion_customer: {
        Args: {
          _address: string
          _email: string
          _name: string
          _phone: string
          _token: string
          _visit_id: string
        }
        Returns: undefined
      }
      replace_recipe_components: {
        Args: { _components: Json; _target_id: string; _target_type: string }
        Returns: undefined
      }
      request_employee_access: {
        Args: { _role: string; _unit_id: string }
        Returns: undefined
      }
      request_promotion_coupon_recovery: {
        Args: { _fingerprint: string; _name: string; _phone: string }
        Returns: undefined
      }
      verify_promotion_coupon_recovery: {
        Args: { _id: string; _operator: string }
        Returns: {
          active: boolean
          code: string
          expires_at: string
          promotion_name: string
          redeemed_at: string
        }[]
      }
    }
    Enums: {
      app_role: "admin" | "gerente" | "operador"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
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
      app_role: ["admin", "gerente", "operador"],
    },
  },
} as const
