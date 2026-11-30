// Five realistic AWS questions shown interactively on the landing page before sign-up
// (includes single-choice, IAM JSON code-reading, and "Choose TWO" multiple response).
export const SAMPLE_QUESTIONS = [
  {
    domain: 'Cloud Concepts',
    difficulty: 'EASY',
    type: 'SINGLE',
    services: ['Amazon EC2 Auto Scaling'],
    referenceUrl: 'https://aws.amazon.com/ec2/autoscaling/',
    text: "An online store's traffic triples during a festive sale and drops back afterwards. The company wants resources to grow and shrink automatically with demand. Which cloud concept is this?",
    explanation:
      "Elasticity is the ability to acquire resources when you need them and release them when you don't, so capacity follows demand automatically (for example with EC2 Auto Scaling).",
    options: [
      {
        text: 'Durability',
        correct: false,
        explanation: "Durability is about not losing data (for example S3's 11 nines), not about changing capacity.",
      },
      {
        text: 'Data sovereignty',
        correct: false,
        explanation: "Data sovereignty is about which country's laws apply to where data is stored.",
      },
      {
        text: 'Fault isolation',
        correct: false,
        explanation: "Fault isolation keeps a failure from spreading (for example across Availability Zones); it doesn't add or remove capacity.",
      },
      {
        text: 'Elasticity',
        correct: true,
      },
    ],
  },
  {
    domain: 'Security and Compliance',
    difficulty: 'MEDIUM',
    type: 'SINGLE',
    services: ['AWS IAM', 'Amazon S3'],
    referenceUrl: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic.html',
    text: 'A developer attaches the following IAM policy to a role. What does it allow?\n\n```json\n{\n  "Version": "2012-10-17",\n  "Statement": [\n    {\n      "Effect": "Allow",\n      "Action": ["s3:GetObject"],\n      "Resource": "arn:aws:s3:::reports-prod/*"\n    }\n  ]\n}\n```',
    explanation:
      'The `s3:GetObject` action on `arn:aws:s3:::reports-prod/*` grants read-only access to objects inside the `reports-prod` bucket, without granting bucket listing or deletion.',
    options: [
      {
        text: 'Reading objects inside the `reports-prod` bucket only',
        correct: true,
      },
      {
        text: 'Full read and write access to all S3 buckets in the account',
        correct: false,
        explanation: 'Only `s3:GetObject` on a single bucket ARN is allowed—no PutObject or wildcard bucket access.',
      },
      {
        text: 'Deleting the `reports-prod` bucket itself',
        correct: false,
        explanation: 'Deleting a bucket requires `s3:DeleteBucket` on the bucket ARN without `/*`.',
      },
      {
        text: 'Listing all buckets in the AWS account',
        correct: false,
        explanation: 'Listing buckets requires `s3:ListAllMyBuckets` or `s3:ListBucket`.',
      },
    ],
  },
  {
    domain: 'Cloud Technology and Services',
    difficulty: 'MEDIUM',
    type: 'SINGLE',
    services: ['Amazon S3'],
    referenceUrl: 'https://aws.amazon.com/s3/storage-classes/',
    text: 'A company must keep financial records for 7 years for compliance. The data will almost never be read, and a retrieval time of up to 12 hours is acceptable. Which Amazon S3 storage class is the MOST cost-effective?',
    explanation:
      'S3 Glacier Deep Archive is the lowest-cost storage class, designed for long-term retention of rarely accessed data. Standard retrievals complete within 12 hours.',
    options: [
      {
        text: 'S3 One Zone-Infrequent Access',
        correct: false,
        explanation: 'One Zone-IA stores data in a single AZ and is still pricier than Deep Archive.',
      },
      {
        text: 'S3 Standard-Infrequent Access',
        correct: false,
        explanation: 'Standard-IA is cheaper than Standard but far more expensive than Deep Archive for 7-year retention.',
      },
      {
        text: 'S3 Standard',
        correct: false,
        explanation: 'Standard is for frequently accessed data and costs much more to store.',
      },
      {
        text: 'S3 Glacier Deep Archive',
        correct: true,
      },
    ],
  },
  {
    domain: 'Security and Compliance',
    difficulty: 'MEDIUM',
    type: 'MULTIPLE',
    selectCount: 2,
    services: ['AWS Shared Responsibility Model'],
    referenceUrl: 'https://aws.amazon.com/compliance/shared-responsibility-model/',
    text: 'Under the AWS Shared Responsibility Model, which TWO tasks are the CUSTOMER responsible for when running Amazon EC2? (Choose TWO.)',
    explanation:
      'AWS handles security OF the cloud (physical data centers, hardware, hypervisor). Customers handle security IN the cloud, including guest OS patching and configuring security group rules.',
    options: [
      {
        text: 'Patching the guest operating system on EC2 instances',
        correct: true,
      },
      {
        text: 'Physical security of AWS data centers',
        correct: false,
        explanation: 'Physical data center security is always AWS’s responsibility.',
      },
      {
        text: 'Configuring security group firewall rules',
        correct: true,
      },
      {
        text: 'Maintaining the underlying EC2 virtualization hypervisor',
        correct: false,
        explanation: 'AWS manages and patches the virtualization layer.',
      },
      {
        text: 'Decommissioning failed physical hard drives',
        correct: false,
        explanation: 'Hardware lifecycle and disk destruction belong to AWS.',
      },
    ],
  },
  {
    domain: 'Billing, Pricing, and Support',
    difficulty: 'EASY',
    type: 'SINGLE',
    services: ['Amazon EC2', 'AWS Savings Plans'],
    referenceUrl: 'https://aws.amazon.com/ec2/pricing/',
    text: 'A media company runs stateless video-rendering batch jobs overnight that can safely be interrupted and resumed later. Which EC2 purchasing option delivers the LOWEST cost?',
    explanation:
      'Amazon EC2 Spot Instances use spare AWS capacity at up to 90% off On-Demand pricing, ideal for fault-tolerant, interruptible batch workloads.',
    options: [
      {
        text: 'On-Demand Instances',
        correct: false,
        explanation: 'On-Demand has no commitment discount and is the highest-priced option.',
      },
      {
        text: 'Dedicated Hosts',
        correct: false,
        explanation: 'Dedicated Hosts reserve entire physical servers—the most expensive option, mainly for bring-your-own-license compliance.',
      },
      {
        text: 'Spot Instances',
        correct: true,
      },
      {
        text: 'Dedicated Instances',
        correct: false,
        explanation: 'Dedicated Instances add a per-region hourly fee for single-tenant hardware isolation.',
      },
    ],
  },
]
