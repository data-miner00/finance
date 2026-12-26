using System;
using System.Collections.Generic;
using System.Text;

namespace Core.Models
{
    public class Tax : Entity
    {
        public string Name { get; set; }

        public decimal Amount { get; set; }

        public string Currency { get; set; }

        public string? Description { get; set; }
    }
}
