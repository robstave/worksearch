import { interviewsApi, type Interview } from '../api';
import { ResourceList } from './ResourcesLayout/ResourceList';

async function list(params: Parameters<typeof interviewsApi.list>[0]) {
  const { items } = await interviewsApi.list(params);
  return { items: items.map(item => ({ ...item, name: item.title })) };
}

function excerpt(label: string, text: string) {
  return <p className="line-clamp-3 wrap-anywhere">
    <span className="font-medium lg:hidden">{label}: </span>{text || '—'}
  </p>;
}

export function ResourceInterviewsPage() {
  return (
    <ResourceList<Interview & { name: string }>
      title="Interviews" singular="Interview" nameLabel="Title"
      basePath="/resources/interviews" list={list}
      columns={[
        { title: 'Story', width: 'w-[19%]', render: item => excerpt('Story', item.storyMd) },
        { title: 'Tags', width: 'w-[13%]', render: item => excerpt('Tags', item.tags.join(', ')) },
        { title: 'Notes', width: 'w-[15%]', render: item => excerpt('Notes', item.notesMd) },
        { title: 'Created', width: 'w-[12%]', render: item => excerpt('Created', new Date(item.createdAt).toLocaleDateString()) },
      ]}
    />
  );
}
