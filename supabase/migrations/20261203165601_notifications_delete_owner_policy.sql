create policy "Users can delete their notifications"
  on public.notifications for delete
  to authenticated
  using ((select auth.uid()) = user_id);