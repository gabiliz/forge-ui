import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
  TextField,
} from '@gabiliz/forge-react';

export default function DialogBasic() {
  return (
    <Dialog>
      <DialogTrigger>Edit profile</DialogTrigger>
      <DialogContent>
        <DialogTitle>Edit profile</DialogTitle>
        <DialogDescription>Changes are visible to your team.</DialogDescription>
        <TextField label="Display name" defaultValue="Ada Lovelace" />
        <div className="row end">
          <DialogClose>Cancel</DialogClose>
          <DialogClose variant="solid">Save</DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
