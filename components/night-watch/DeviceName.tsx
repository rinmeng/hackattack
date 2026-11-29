'use client';

import { useState } from 'react';

import { Check, Pencil, X } from 'lucide-react';

import { Text } from '@/components/Text';
import { Button, Input } from '@/components/ui';
import { useToast } from '@/hooks/use-toast';
import { renameDevice } from '@/lib/night-watch/client-api';
import { deviceTitle } from '@/lib/night-watch/format';
import type { NwDeviceRow } from '@/lib/types';

/**
 * A device's dashboard name with a pencil to rename it in place. Enter saves, Escape
 * cancels, and saving a blank name goes back to the room the sensor reports. The new
 * name shows everywhere on the next stream tick (about a second).
 */
export function DeviceName({ device }: { device: NwDeviceRow }) {
  const { toast } = useToast();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const title = deviceTitle(device);

  const start = () => {
    setDraft(title);
    setEditing(true);
  };

  const save = async () => {
    const next = draft.trim();
    // Typing the reported room back in is the same as clearing the name.
    const value = next === '' || next === device.room ? null : next;
    if (value === device.display_name) {
      setEditing(false);
      return;
    }
    setSaving(true);
    try {
      await renameDevice(device.id, value);
      toast.success(value ? `Renamed to ${value}` : `Back to ${device.room}`);
      setEditing(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not rename.');
    } finally {
      setSaving(false);
    }
  };

  if (!editing) {
    return (
      <div className='flex items-center gap-1'>
        <div className='flex flex-col'>
          <Text variant='label' size='sm'>
            {title}
          </Text>
          <Text variant='muted' size='xs'>
            {device.display_name ? `${device.room} · ${device.name}` : device.name}
          </Text>
        </div>
        <Button
          size='icon-sm'
          variant='ghost'
          aria-label={`Rename ${title}`}
          onClick={start}
        >
          <Pencil />
        </Button>
      </div>
    );
  }

  return (
    <form
      className='flex items-center gap-1'
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <Input
        autoFocus
        aria-label='Device name'
        className='h-8 w-40'
        maxLength={60}
        placeholder={device.room}
        value={draft}
        disabled={saving}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setEditing(false);
        }}
      />
      <Button size='icon-sm' type='submit' aria-label='Save name' disabled={saving}>
        <Check />
      </Button>
      <Button
        size='icon-sm'
        variant='ghost'
        type='button'
        aria-label='Cancel'
        disabled={saving}
        onClick={() => setEditing(false)}
      >
        <X />
      </Button>
    </form>
  );
}
