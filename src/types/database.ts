export type Json =
  string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      albums: {
        Row: {
          artist_credit: string | null;
          artist_kind: string;
          artist_norm: string | null;
          artwork_ref: string | null;
          created_at: string;
          created_by: string | null;
          genre: string | null;
          household_id: string;
          id: string;
          match_key: string | null;
          original_year: number | null;
          reference_release_id: string | null;
          release_group_id: string | null;
          source: string;
          title: string;
          title_norm: string | null;
          updated_at: string;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          artist_credit?: string | null;
          artist_kind: string;
          artist_norm?: never;
          artwork_ref?: string | null;
          created_at?: string;
          created_by?: string | null;
          genre?: string | null;
          household_id: string;
          id?: string;
          match_key?: never;
          original_year?: number | null;
          reference_release_id?: string | null;
          release_group_id?: string | null;
          source?: string;
          title: string;
          title_norm?: never;
          updated_at?: string;
          version?: number;
        };
        Update: {
          artist_credit?: string | null;
          artist_kind?: string;
          artist_norm?: never;
          artwork_ref?: string | null;
          created_at?: string;
          created_by?: string | null;
          genre?: string | null;
          household_id?: string;
          id?: string;
          match_key?: never;
          original_year?: number | null;
          reference_release_id?: string | null;
          release_group_id?: string | null;
          source?: string;
          title?: string;
          title_norm?: never;
          updated_at?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "albums_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "albums_household_id_fkey";
            columns: ["household_id"];
            isOneToOne: false;
            referencedRelation: "households";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "albums_reference_release";
            columns: ["household_id", "id", "reference_release_id"];
            isOneToOne: false;
            referencedRelation: "releases";
            referencedColumns: ["household_id", "album_id", "id"];
          },
        ];
      };
      copies: {
        Row: {
          acquired_on: string | null;
          album_id: string;
          archived_at: string | null;
          archived_by: string | null;
          confirmed_release_id: string | null;
          created_at: string;
          created_by: string | null;
          creation_key: string;
          household_id: string;
          id: string;
          location: string | null;
          notes: string | null;
          owner_user_id: string | null;
          request_hash: string | null;
          updated_at: string;
          updated_by: string | null;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          acquired_on?: string | null;
          album_id: string;
          archived_at?: string | null;
          archived_by?: string | null;
          confirmed_release_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          creation_key: string;
          household_id: string;
          id?: string;
          location?: string | null;
          notes?: string | null;
          owner_user_id?: string | null;
          request_hash?: string | null;
          updated_at?: string;
          updated_by?: string | null;
          version?: number;
        };
        Update: {
          acquired_on?: string | null;
          album_id?: string;
          archived_at?: string | null;
          archived_by?: string | null;
          confirmed_release_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          creation_key?: string;
          household_id?: string;
          id?: string;
          location?: string | null;
          notes?: string | null;
          owner_user_id?: string | null;
          request_hash?: string | null;
          updated_at?: string;
          updated_by?: string | null;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "copies_archived_by_fkey";
            columns: ["archived_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "copies_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "copies_household_id_album_id_confirmed_release_id_fkey";
            columns: ["household_id", "album_id", "confirmed_release_id"];
            isOneToOne: false;
            referencedRelation: "releases";
            referencedColumns: ["household_id", "album_id", "id"];
          },
          {
            foreignKeyName: "copies_household_id_album_id_fkey";
            columns: ["household_id", "album_id"];
            isOneToOne: false;
            referencedRelation: "albums";
            referencedColumns: ["household_id", "id"];
          },
          {
            foreignKeyName: "copies_household_id_owner_user_id_fkey";
            columns: ["household_id", "owner_user_id"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["household_id", "user_id"];
          },
          {
            foreignKeyName: "copies_updated_by_fkey";
            columns: ["updated_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      copy_events: {
        Row: {
          actor_id: string | null;
          at: string;
          changed_fields: NonNullable<Json>;
          copy_id: string;
          household_id: string;
          id: number;
          kind: string;
        };
        ComputedFields: never;
        Insert: {
          actor_id?: string | null;
          at?: string;
          changed_fields?: NonNullable<Json>;
          copy_id: string;
          household_id: string;
          id?: never;
          kind: string;
        };
        Update: {
          actor_id?: string | null;
          at?: string;
          changed_fields?: NonNullable<Json>;
          copy_id?: string;
          household_id?: string;
          id?: never;
          kind?: string;
        };
        Relationships: [
          {
            foreignKeyName: "copy_events_household_id_copy_id_fkey";
            columns: ["household_id", "copy_id"];
            isOneToOne: false;
            referencedRelation: "copies";
            referencedColumns: ["household_id", "id"];
          },
        ];
      };
      favorites: {
        Row: {
          album_id: string;
          created_at: string;
          household_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          album_id: string;
          created_at?: string;
          household_id: string;
          user_id: string;
        };
        Update: {
          album_id?: string;
          created_at?: string;
          household_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "favorites_household_id_album_id_fkey";
            columns: ["household_id", "album_id"];
            isOneToOne: false;
            referencedRelation: "albums";
            referencedColumns: ["household_id", "id"];
          },
          {
            foreignKeyName: "favorites_household_id_user_id_fkey";
            columns: ["household_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["household_id", "user_id"];
          },
        ];
      };
      household_revisions: {
        Row: {
          household_id: string;
          revision: number;
        };
        ComputedFields: never;
        Insert: {
          household_id: string;
          revision?: number;
        };
        Update: {
          household_id?: string;
          revision?: number;
        };
        Relationships: [
          {
            foreignKeyName: "household_revisions_household_id_fkey";
            columns: ["household_id"];
            isOneToOne: true;
            referencedRelation: "households";
            referencedColumns: ["id"];
          },
        ];
      };
      households: {
        Row: {
          created_at: string;
          created_by: string | null;
          id: string;
          name: string;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          name: string;
          version?: number;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          name?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "households_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      invitations: {
        Row: {
          accepted_at: string | null;
          accepted_by: string | null;
          created_at: string;
          created_by: string | null;
          expires_at: string;
          household_id: string;
          id: string;
          normalized_email: string;
          revoked_at: string | null;
          revoked_by: string | null;
          token_digest: string;
        };
        ComputedFields: never;
        Insert: {
          accepted_at?: string | null;
          accepted_by?: string | null;
          created_at?: string;
          created_by?: string | null;
          expires_at: string;
          household_id: string;
          id?: string;
          normalized_email: string;
          revoked_at?: string | null;
          revoked_by?: string | null;
          token_digest: string;
        };
        Update: {
          accepted_at?: string | null;
          accepted_by?: string | null;
          created_at?: string;
          created_by?: string | null;
          expires_at?: string;
          household_id?: string;
          id?: string;
          normalized_email?: string;
          revoked_at?: string | null;
          revoked_by?: string | null;
          token_digest?: string;
        };
        Relationships: [
          {
            foreignKeyName: "invitations_accepted_by_fkey";
            columns: ["accepted_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invitations_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invitations_household_id_fkey";
            columns: ["household_id"];
            isOneToOne: false;
            referencedRelation: "households";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invitations_revoked_by_fkey";
            columns: ["revoked_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      membership_events: {
        Row: {
          actor_id: string | null;
          at: string;
          household_id: string;
          id: number;
          kind: string;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          actor_id?: string | null;
          at?: string;
          household_id: string;
          id?: never;
          kind: string;
          user_id?: string | null;
        };
        Update: {
          actor_id?: string | null;
          at?: string;
          household_id?: string;
          id?: never;
          kind?: string;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "membership_events_household_id_fkey";
            columns: ["household_id"];
            isOneToOne: false;
            referencedRelation: "households";
            referencedColumns: ["id"];
          },
        ];
      };
      memberships: {
        Row: {
          household_id: string;
          joined_at: string;
          role: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          household_id: string;
          joined_at?: string;
          role: string;
          user_id: string;
        };
        Update: {
          household_id?: string;
          joined_at?: string;
          role?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "memberships_household_id_fkey";
            columns: ["household_id"];
            isOneToOne: false;
            referencedRelation: "households";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "memberships_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          display_name: string;
          id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          display_name: string;
          id: string;
        };
        Update: {
          created_at?: string;
          display_name?: string;
          id?: string;
        };
        Relationships: [];
      };
      releases: {
        Row: {
          album_id: string;
          barcode_gtin14: string | null;
          barcode_raw: string | null;
          catalog_number: string | null;
          created_at: string;
          fetched_at: string | null;
          format: string;
          household_id: string;
          id: string;
          label: string | null;
          provider_release_id: string | null;
          release_year: number | null;
          source: string;
          source_url: string | null;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          album_id: string;
          barcode_gtin14?: string | null;
          barcode_raw?: string | null;
          catalog_number?: string | null;
          created_at?: string;
          fetched_at?: string | null;
          format?: string;
          household_id: string;
          id?: string;
          label?: string | null;
          provider_release_id?: string | null;
          release_year?: number | null;
          source?: string;
          source_url?: string | null;
          version?: number;
        };
        Update: {
          album_id?: string;
          barcode_gtin14?: string | null;
          barcode_raw?: string | null;
          catalog_number?: string | null;
          created_at?: string;
          fetched_at?: string | null;
          format?: string;
          household_id?: string;
          id?: string;
          label?: string | null;
          provider_release_id?: string | null;
          release_year?: number | null;
          source?: string;
          source_url?: string | null;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "releases_household_id_album_id_fkey";
            columns: ["household_id", "album_id"];
            isOneToOne: false;
            referencedRelation: "albums";
            referencedColumns: ["household_id", "id"];
          },
        ];
      };
      scan_captures: {
        Row: {
          capture_uuid: string;
          created_at: string;
          household_id: string;
          id: string;
          image_expires_at: string | null;
          image_key: string | null;
          perceptual_hash: string | null;
          sequence: number;
          session_id: string;
          thumb_key: string | null;
        };
        ComputedFields: never;
        Insert: {
          capture_uuid: string;
          created_at?: string;
          household_id: string;
          id?: string;
          image_expires_at?: string | null;
          image_key?: string | null;
          perceptual_hash?: string | null;
          sequence: number;
          session_id: string;
          thumb_key?: string | null;
        };
        Update: {
          capture_uuid?: string;
          created_at?: string;
          household_id?: string;
          id?: string;
          image_expires_at?: string | null;
          image_key?: string | null;
          perceptual_hash?: string | null;
          sequence?: number;
          session_id?: string;
          thumb_key?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "scan_captures_household_id_session_id_fkey";
            columns: ["household_id", "session_id"];
            isOneToOne: false;
            referencedRelation: "scan_sessions";
            referencedColumns: ["household_id", "id"];
          },
        ];
      };
      scan_items: {
        Row: {
          bbox: Json | null;
          candidates: Json | null;
          capture_id: string;
          created_at: string;
          detection_index: number;
          failure_code: string | null;
          household_id: string;
          id: string;
          saved_copy_id: string | null;
          session_id: string;
          state: string;
          updated_at: string;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          bbox?: Json | null;
          candidates?: Json | null;
          capture_id: string;
          created_at?: string;
          detection_index?: number;
          failure_code?: string | null;
          household_id: string;
          id?: string;
          saved_copy_id?: string | null;
          session_id: string;
          state: string;
          updated_at?: string;
          version?: number;
        };
        Update: {
          bbox?: Json | null;
          candidates?: Json | null;
          capture_id?: string;
          created_at?: string;
          detection_index?: number;
          failure_code?: string | null;
          household_id?: string;
          id?: string;
          saved_copy_id?: string | null;
          session_id?: string;
          state?: string;
          updated_at?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "scan_items_household_id_capture_id_fkey";
            columns: ["household_id", "capture_id"];
            isOneToOne: false;
            referencedRelation: "scan_captures";
            referencedColumns: ["household_id", "id"];
          },
          {
            foreignKeyName: "scan_items_household_id_saved_copy_id_fkey";
            columns: ["household_id", "saved_copy_id"];
            isOneToOne: false;
            referencedRelation: "copies";
            referencedColumns: ["household_id", "id"];
          },
          {
            foreignKeyName: "scan_items_household_id_session_id_fkey";
            columns: ["household_id", "session_id"];
            isOneToOne: false;
            referencedRelation: "scan_sessions";
            referencedColumns: ["household_id", "id"];
          },
        ];
      };
      scan_sessions: {
        Row: {
          created_by: string | null;
          default_location: string | null;
          default_owner_user_id: string | null;
          finished_at: string | null;
          household_id: string;
          id: string;
          started_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_by?: string | null;
          default_location?: string | null;
          default_owner_user_id?: string | null;
          finished_at?: string | null;
          household_id: string;
          id?: string;
          started_at?: string;
        };
        Update: {
          created_by?: string | null;
          default_location?: string | null;
          default_owner_user_id?: string | null;
          finished_at?: string | null;
          household_id?: string;
          id?: string;
          started_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "scan_sessions_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "scan_sessions_household_id_default_owner_user_id_fkey";
            columns: ["household_id", "default_owner_user_id"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["household_id", "user_id"];
          },
          {
            foreignKeyName: "scan_sessions_household_id_fkey";
            columns: ["household_id"];
            isOneToOne: false;
            referencedRelation: "households";
            referencedColumns: ["id"];
          },
        ];
      };
      tracks: {
        Row: {
          artist_credit: string | null;
          artist_norm: string | null;
          disc_number: number;
          duration_ms: number | null;
          household_id: string;
          id: string;
          ordinal: number;
          position_text: string | null;
          release_id: string;
          side: string | null;
          title: string;
          title_norm: string | null;
        };
        ComputedFields: never;
        Insert: {
          artist_credit?: string | null;
          artist_norm?: never;
          disc_number: number;
          duration_ms?: number | null;
          household_id: string;
          id?: string;
          ordinal: number;
          position_text?: string | null;
          release_id: string;
          side?: string | null;
          title: string;
          title_norm?: never;
        };
        Update: {
          artist_credit?: string | null;
          artist_norm?: never;
          disc_number?: number;
          duration_ms?: number | null;
          household_id?: string;
          id?: string;
          ordinal?: number;
          position_text?: string | null;
          release_id?: string;
          side?: string | null;
          title?: string;
          title_norm?: never;
        };
        Relationships: [
          {
            foreignKeyName: "tracks_household_id_release_id_fkey";
            columns: ["household_id", "release_id"];
            isOneToOne: false;
            referencedRelation: "releases";
            referencedColumns: ["household_id", "id"];
          },
        ];
      };
      user_preferences: {
        Row: {
          last_household_id: string | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          last_household_id?: string | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          last_household_id?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_preferences_last_membership";
            columns: ["last_household_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["household_id", "user_id"];
          },
          {
            foreignKeyName: "user_preferences_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      vision_usage: {
        Row: {
          calls: number;
          day: string;
          household_id: string;
        };
        ComputedFields: never;
        Insert: {
          calls?: number;
          day: string;
          household_id: string;
        };
        Update: {
          calls?: number;
          day?: string;
          household_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "vision_usage_household_id_fkey";
            columns: ["household_id"];
            isOneToOne: false;
            referencedRelation: "households";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      accept_invite: {
        Args: { p_token: string };
        Returns: {
          created_at: string;
          created_by: string | null;
          id: string;
          name: string;
          version: number;
        };
        SetofOptions: {
          from: "*";
          to: "households";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      ack_capture: {
        Args: {
          p_capture_uuid: string;
          p_household_id: string;
          p_image_key: string;
          p_perceptual_hash: string;
          p_session_id: string;
          p_thumb_key: string;
        };
        Returns: Json;
      };
      add_copy: {
        Args: {
          p_acknowledged_copy_ids: string[];
          p_acquired_on: string;
          p_album_id: string;
          p_artist_credit: string;
          p_artist_kind: string;
          p_creation_key: string;
          p_duplicate_decision: string;
          p_genre: string;
          p_household_id: string;
          p_location: string;
          p_notes: string;
          p_original_year: number;
          p_owner_user_id: string;
          p_release_group_id: string;
          p_title: string;
          p_tracks: Json;
        };
        Returns: Json;
      };
      archive_copy: {
        Args: { p_copy_id: string; p_expected_version: number };
        Returns: {
          acquired_on: string | null;
          album_id: string;
          archived_at: string | null;
          archived_by: string | null;
          confirmed_release_id: string | null;
          created_at: string;
          created_by: string | null;
          creation_key: string;
          household_id: string;
          id: string;
          location: string | null;
          notes: string | null;
          owner_user_id: string | null;
          request_hash: string | null;
          updated_at: string;
          updated_by: string | null;
          version: number;
        };
        SetofOptions: {
          from: "*";
          to: "copies";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      attach_catalog_release: {
        Args: {
          p_album_id: string;
          p_artwork_ref: string;
          p_barcode_raw: string;
          p_catalog_number: string;
          p_household_id: string;
          p_provider_release_id: string;
          p_release_year: number;
          p_tracks: Json;
        };
        Returns: {
          album_id: string;
          barcode_gtin14: string | null;
          barcode_raw: string | null;
          catalog_number: string | null;
          created_at: string;
          fetched_at: string | null;
          format: string;
          household_id: string;
          id: string;
          label: string | null;
          provider_release_id: string | null;
          release_year: number | null;
          source: string;
          source_url: string | null;
          version: number;
        };
        SetofOptions: {
          from: "*";
          to: "releases";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      change_copy_match: {
        Args: {
          p_confirmed_release_id: string;
          p_copy_id: string;
          p_expected_version: number;
        };
        Returns: {
          acquired_on: string | null;
          album_id: string;
          archived_at: string | null;
          archived_by: string | null;
          confirmed_release_id: string | null;
          created_at: string;
          created_by: string | null;
          creation_key: string;
          household_id: string;
          id: string;
          location: string | null;
          notes: string | null;
          owner_user_id: string | null;
          request_hash: string | null;
          updated_at: string;
          updated_by: string | null;
          version: number;
        };
        SetofOptions: {
          from: "*";
          to: "copies";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      create_household: {
        Args: { p_name: string };
        Returns: {
          created_at: string;
          created_by: string | null;
          id: string;
          name: string;
          version: number;
        };
        SetofOptions: {
          from: "*";
          to: "households";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      discard_scan: {
        Args: { p_expected_version: number; p_item_id: string };
        Returns: {
          bbox: Json | null;
          candidates: Json | null;
          capture_id: string;
          created_at: string;
          detection_index: number;
          failure_code: string | null;
          household_id: string;
          id: string;
          saved_copy_id: string | null;
          session_id: string;
          state: string;
          updated_at: string;
          version: number;
        };
        SetofOptions: {
          from: "*";
          to: "scan_items";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      edit_copy: {
        Args: {
          p_acquired_on: string;
          p_copy_id: string;
          p_expected_version: number;
          p_location: string;
          p_notes: string;
          p_owner_user_id: string;
        };
        Returns: {
          acquired_on: string | null;
          album_id: string;
          archived_at: string | null;
          archived_by: string | null;
          confirmed_release_id: string | null;
          created_at: string;
          created_by: string | null;
          creation_key: string;
          household_id: string;
          id: string;
          location: string | null;
          notes: string | null;
          owner_user_id: string | null;
          request_hash: string | null;
          updated_at: string;
          updated_by: string | null;
          version: number;
        };
        SetofOptions: {
          from: "*";
          to: "copies";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      enqueue_enrichment: {
        Args: { p_copy_id: string; p_household_id: string };
        Returns: undefined;
      };
      finish_scan_session: {
        Args: { p_session_id: string };
        Returns: {
          created_by: string | null;
          default_location: string | null;
          default_owner_user_id: string | null;
          finished_at: string | null;
          household_id: string;
          id: string;
          started_at: string;
        };
        SetofOptions: {
          from: "*";
          to: "scan_sessions";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      issue_invite: {
        Args: { p_email: string; p_household_id: string };
        Returns: {
          expires_at: string;
          invitation_id: string;
          token: string;
        }[];
      };
      leave_household: { Args: { p_household_id: string }; Returns: undefined };
      pending_invites_for_me: {
        Args: Record<PropertyKey, never>;
        Returns: {
          expires_at: string;
          household_id: string;
          household_name: string;
          invitation_id: string;
        }[];
      };
      preview_invite: {
        Args: { p_token: string };
        Returns: {
          household_name: string;
          status: string;
        }[];
      };
      remove_member: {
        Args: { p_household_id: string; p_user_id: string };
        Returns: undefined;
      };
      rename_household: {
        Args: { p_household_id: string; p_name: string };
        Returns: {
          created_at: string;
          created_by: string | null;
          id: string;
          name: string;
          version: number;
        };
        SetofOptions: {
          from: "*";
          to: "households";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      replace_release_tracks: {
        Args: { p_expected_version: number; p_release_id: string; p_tracks: Json };
        Returns: {
          album_id: string;
          barcode_gtin14: string | null;
          barcode_raw: string | null;
          catalog_number: string | null;
          created_at: string;
          fetched_at: string | null;
          format: string;
          household_id: string;
          id: string;
          label: string | null;
          provider_release_id: string | null;
          release_year: number | null;
          source: string;
          source_url: string | null;
          version: number;
        };
        SetofOptions: {
          from: "*";
          to: "releases";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      restore_copy: {
        Args: { p_copy_id: string; p_expected_version: number };
        Returns: {
          acquired_on: string | null;
          album_id: string;
          archived_at: string | null;
          archived_by: string | null;
          confirmed_release_id: string | null;
          created_at: string;
          created_by: string | null;
          creation_key: string;
          household_id: string;
          id: string;
          location: string | null;
          notes: string | null;
          owner_user_id: string | null;
          request_hash: string | null;
          updated_at: string;
          updated_by: string | null;
          version: number;
        };
        SetofOptions: {
          from: "*";
          to: "copies";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      retry_scan: {
        Args: { p_expected_version: number; p_item_id: string };
        Returns: {
          bbox: Json | null;
          candidates: Json | null;
          capture_id: string;
          created_at: string;
          detection_index: number;
          failure_code: string | null;
          household_id: string;
          id: string;
          saved_copy_id: string | null;
          session_id: string;
          state: string;
          updated_at: string;
          version: number;
        };
        SetofOptions: {
          from: "*";
          to: "scan_items";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      review_scan: {
        Args: {
          p_artist_credit: string;
          p_artist_kind: string;
          p_duplicate_decision: string;
          p_expected_version: number;
          p_item_id: string;
          p_location: string;
          p_title: string;
        };
        Returns: Json;
      };
      revoke_invite: { Args: { p_invitation_id: string }; Returns: undefined };
      rotate_invite: {
        Args: { p_invitation_id: string };
        Returns: {
          expires_at: string;
          invitation_id: string;
          token: string;
        }[];
      };
      search_library: {
        Args: {
          p_household_id: string;
          p_limit?: number;
          p_offset?: number;
          p_query: string;
          p_sort: string;
        };
        Returns: Json;
      };
      set_favorite: {
        Args: { p_album_id: string; p_favorite: boolean; p_household_id: string };
        Returns: undefined;
      };
      set_last_household: { Args: { p_household_id: string }; Returns: undefined };
      start_scan_session: {
        Args: {
          p_default_location: string;
          p_default_owner_user_id: string;
          p_household_id: string;
        };
        Returns: {
          created_by: string | null;
          default_location: string | null;
          default_owner_user_id: string | null;
          finished_at: string | null;
          household_id: string;
          id: string;
          started_at: string;
        };
        SetofOptions: {
          from: "*";
          to: "scan_sessions";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      update_display_name: {
        Args: { p_display_name: string };
        Returns: {
          created_at: string;
          display_name: string;
          id: string;
        };
        SetofOptions: {
          from: "*";
          to: "profiles";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      worker_apply_enrichment: {
        Args: {
          p_artwork_ref: string;
          p_barcode_raw: string;
          p_catalog_number: string;
          p_copy_id: string;
          p_provider_release_id: string;
          p_release_year: number;
          p_tracks: Json;
        };
        Returns: string;
      };
      worker_cache_get: {
        Args: { p_key: string; p_kind: string; p_provider: string };
        Returns: Json;
      };
      worker_cache_put: {
        Args: {
          p_key: string;
          p_kind: string;
          p_provider: string;
          p_response: Json;
          p_status: string;
          p_ttl: string;
        };
        Returns: undefined;
      };
      worker_claim_job: { Args: { p_lease_seconds?: number }; Returns: Json };
      worker_complete_job: {
        Args: {
          p_candidates: Json;
          p_expected_version: number;
          p_failure_code: string;
          p_item_id: string;
          p_job_id: number;
          p_lease_token: string;
          p_state: string;
        };
        Returns: boolean;
      };
      worker_fail_job: {
        Args: {
          p_error_code: string;
          p_job_id: number;
          p_lease_token: string;
          p_retry: boolean;
        };
        Returns: undefined;
      };
      worker_finish_job: {
        Args: { p_job_id: number; p_lease_token: string };
        Returns: boolean;
      };
      worker_reserve_slot: {
        Args: { p_interactive: boolean; p_provider: string; p_spacing_ms: number };
        Returns: string;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
