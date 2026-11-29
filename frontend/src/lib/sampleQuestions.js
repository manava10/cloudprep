// Three questions from the CLF-C02 mock, shown on the landing page before sign-up.
export const SAMPLE_QUESTIONS = [
  {
    "domain": "Cloud Concepts",
    "text": "An online store's traffic triples during a festive sale and drops back afterwards. The company wants resources to grow and shrink automatically with demand. Which cloud concept is this?",
    "explanation": "Elasticity is the ability to acquire resources when you need them and release them when you don't, so capacity follows demand automatically (for example with EC2 Auto Scaling).",
    "options": [
      {
        "text": "Durability",
        "correct": false
      },
      {
        "text": "Data sovereignty",
        "correct": false
      },
      {
        "text": "Fault isolation",
        "correct": false
      },
      {
        "text": "Elasticity",
        "correct": true
      }
    ]
  },
  {
    "domain": "Security and Compliance",
    "text": "Under the AWS shared responsibility model, which of the following is AWS responsible for?",
    "explanation": "AWS is responsible for security OF the cloud: the hardware, software, networking and facilities that run AWS services. Customers are responsible for security IN the cloud, such as guest OS patching, security groups and data encryption choices.",
    "options": [
      {
        "text": "Physical security of AWS data centers",
        "correct": true
      },
      {
        "text": "Encrypting customer data stored in Amazon S3",
        "correct": false
      },
      {
        "text": "Patching the guest operating system on Amazon EC2 instances",
        "correct": false
      },
      {
        "text": "Configuring security group rules",
        "correct": false
      }
    ]
  },
  {
    "domain": "Cloud Technology and Services",
    "text": "A company must keep financial records for 7 years for compliance. The data will almost never be read, and a retrieval time of up to 12 hours is acceptable. Which Amazon S3 storage class is the MOST cost-effective?",
    "explanation": "S3 Glacier Deep Archive is the lowest-cost storage class, designed for long-term retention of rarely accessed data. Standard retrievals complete within 12 hours.",
    "options": [
      {
        "text": "S3 One Zone-Infrequent Access",
        "correct": false
      },
      {
        "text": "S3 Standard-Infrequent Access",
        "correct": false
      },
      {
        "text": "S3 Standard",
        "correct": false
      },
      {
        "text": "S3 Glacier Deep Archive",
        "correct": true
      }
    ]
  }
]
