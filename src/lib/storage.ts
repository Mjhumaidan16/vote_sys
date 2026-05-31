import { supabase } from './supabase';

export async function uploadImage(file: File, bucket: string, path: string): Promise<string> {
  if (!file) throw new Error('No file selected');

  const ext = file.name.split('.').pop();
  const fileName = `${path}-${Date.now()}.${ext}`;

  const { error } = await supabase.storage.from(bucket).upload(fileName, file, { upsert: false });

  if (error) throw error;

  const { data } = supabase.storage.from(bucket).getPublicUrl(fileName);
  return data.publicUrl;
}
